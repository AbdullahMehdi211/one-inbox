import { HttpException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { MessageStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ClassificationService } from '../classification/classification.service';
import { ProcessingJobsService } from './processing-jobs.service';
import { ProcessingSettings } from './processing-settings.service';

@Injectable()
export class MessageProcessingWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MessageProcessingWorker.name);
  private timer?: NodeJS.Timeout;
  private polling = false;
  private stopping = false;
  private currentPoll?: Promise<void>;

  constructor(private readonly prisma: PrismaService, private readonly jobs: ProcessingJobsService, private readonly classifier: ClassificationService, private readonly settings: ProcessingSettings) {}

  onModuleInit(): void {
    if (!this.settings.enabled) return;
    this.timer = setInterval(() => { void this.poll(); }, this.settings.pollIntervalMs);
    this.timer.unref?.();
    void this.poll();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await this.currentPoll;
  }

  async poll(): Promise<void> {
    if (this.polling || this.stopping || !this.settings.enabled) return;
    this.polling = true;
    this.currentPoll = this.runPoll();
    await this.currentPoll;
  }

  private async runPoll(): Promise<void> {
    try {
      await Promise.all(Array.from({ length: this.settings.concurrency }, () => this.processOne()));
    } catch {
      this.logger.warn(JSON.stringify({ event: 'message_processing_poll', outcome: 'failure', errorCategory: 'database_unavailable' }));
    } finally {
      this.polling = false;
      this.currentPoll = undefined;
    }
  }

  async processOne(): Promise<boolean> {
    if (this.stopping) return false;
    let job: Awaited<ReturnType<ProcessingJobsService['claimNext']>>;
    try {
      job = await this.jobs.claimNext();
    } catch {
      this.logger.warn(JSON.stringify({ event: 'message_processing_claim', outcome: 'failure', errorCategory: 'database_unavailable' }));
      return false;
    }
    if (!job) return false;

    const heartbeat = setInterval(() => {
      void this.jobs.renewLease(job).then((renewed) => {
        if (!renewed) this.logger.warn(JSON.stringify({ event: 'message_processing_lease', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'lost' }));
      }).catch(() => this.logger.warn(JSON.stringify({ event: 'message_processing_lease', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'renewal_failed', errorCategory: 'database_unavailable' })));
    }, Math.max(1000, Math.floor(this.settings.jobLeaseMs / 3)));
    heartbeat.unref?.();
    try {
      const message = await this.prisma.inboxMessage.findFirst({ where: { id: job.messageId, workspaceId: job.workspaceId }, select: { status: true } });
      if (!message) {
        await this.jobs.failAttempt(job, 'message_missing', false);
        return true;
      }
      // A crash after classification committed but before job completion is recovered without classifying twice.
      if (message.status !== MessageStatus.RECEIVED) {
        await this.jobs.complete(job);
        return true;
      }
      await this.classifier.classify(null, job.workspaceId, job.messageId, { jobId: job.id, leaseToken: job.leaseToken, leaseMs: this.settings.jobLeaseMs });
      const completed = await this.jobs.complete(job);
      if (!completed) return true;
      this.logger.log(JSON.stringify({ event: 'message_processing', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'completed', attempt: job.attemptCount }));
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : undefined;
      if (status === 409) {
        this.logger.warn(JSON.stringify({ event: 'message_processing_lease', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'stale_worker_ignored' }));
        return true;
      }
      const retryable = status === 503 || status === undefined;
      const category = status === 503 ? 'classification_unavailable' : status === 502 ? 'classification_invalid' : status === 404 ? 'message_or_workspace_missing' : status === undefined ? 'database_or_worker_error' : 'classification_rejected';
      try {
        await this.jobs.failAttempt(job, category, retryable);
      } catch {
        // The lease recovers this job if PostgreSQL is also unavailable while recording the failure.
        this.logger.warn(JSON.stringify({ event: 'message_processing', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'failure_recording_failed', errorCategory: 'database_unavailable' }));
      }
      this.logger.warn(JSON.stringify({ event: 'message_processing', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'failure', errorCategory: category, attempt: job.attemptCount }));
    } finally {
      clearInterval(heartbeat);
    }
    return true;
  }
}
