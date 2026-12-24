import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MessageProcessingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ProcessingSettings } from './processing-settings.service';
import { ListFailedProcessingQueryDto } from './list-failed-processing-query.dto';

interface ClaimedProcessingJob {
  id: string;
  workspaceId: string;
  messageId: string;
  attemptCount: number;
  maxAttempts: number;
  leaseToken: string;
}

@Injectable()
export class ProcessingJobsService {
  constructor(private readonly prisma: PrismaService, private readonly settings: ProcessingSettings) {}

  enqueue(tx: Prisma.TransactionClient, workspaceId: string, messageId: string) {
    return tx.messageProcessingJob.create({ data: { workspaceId, messageId, maxAttempts: this.settings.maxAttempts } });
  }

  async claimNext(): Promise<ClaimedProcessingJob | null> {
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE "message_processing_jobs"
      SET "status" = CASE WHEN "attemptCount" >= "maxAttempts" THEN 'FAILED'::"MessageProcessingStatus" ELSE 'RETRY_PENDING'::"MessageProcessingStatus" END,
          "lastErrorCategory" = 'worker_lease_expired',
          "nextRetryAt" = NOW(),
          "leaseExpiresAt" = NULL,
          "leaseToken" = NULL,
          "processingStartedAt" = NULL,
          "updatedAt" = NOW()
      WHERE "status" = 'PROCESSING' AND "leaseExpiresAt" <= NOW()
    `);

    const leaseMs = this.settings.jobLeaseMs;
    const leaseToken = randomUUID();
    const rows = await this.prisma.$queryRaw<ClaimedProcessingJob[]>(Prisma.sql`
      WITH candidate AS (
        SELECT "id"
        FROM "message_processing_jobs"
        WHERE "status" IN ('PENDING', 'RETRY_PENDING')
          AND "nextRetryAt" <= NOW()
          AND "attemptCount" < "maxAttempts"
        ORDER BY "nextRetryAt" ASC, "createdAt" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE "message_processing_jobs" AS job
      SET "status" = 'PROCESSING',
          "attemptCount" = job."attemptCount" + 1,
          "processingStartedAt" = NOW(),
          "leaseExpiresAt" = NOW() + (${leaseMs} * INTERVAL '1 millisecond'),
          "leaseToken" = ${leaseToken}::uuid,
          "lastErrorCategory" = NULL,
          "updatedAt" = NOW()
      FROM candidate
      WHERE job."id" = candidate."id"
      RETURNING job."id", job."workspaceId", job."messageId", job."attemptCount", job."maxAttempts", job."leaseToken"
    `);
    return rows[0] ?? null;
  }

  async renewLease(job: ClaimedProcessingJob): Promise<boolean> {
    const result = await this.prisma.messageProcessingJob.updateMany({
      where: { id: job.id, status: MessageProcessingStatus.PROCESSING, leaseToken: job.leaseToken, leaseExpiresAt: { gt: new Date() } },
      data: { leaseExpiresAt: new Date(Date.now() + this.settings.jobLeaseMs) },
    });
    return result.count === 1;
  }

  async complete(job: ClaimedProcessingJob): Promise<boolean> {
    const result = await this.prisma.messageProcessingJob.updateMany({
      where: { id: job.id, status: MessageProcessingStatus.PROCESSING, leaseToken: job.leaseToken },
      data: { status: MessageProcessingStatus.COMPLETED, completedAt: new Date(), leaseExpiresAt: null, leaseToken: null, lastErrorCategory: null },
    });
    return result.count === 1;
  }

  async failAttempt(job: ClaimedProcessingJob, errorCategory: string, retryable: boolean): Promise<void> {
    const mayRetry = retryable && job.attemptCount < job.maxAttempts;
    const delay = Math.min(this.settings.initialRetryDelayMs * 2 ** Math.max(0, job.attemptCount - 1), this.settings.maxRetryDelayMs);
    await this.prisma.messageProcessingJob.updateMany({
      where: { id: job.id, status: MessageProcessingStatus.PROCESSING, leaseToken: job.leaseToken },
      data: {
        status: mayRetry ? MessageProcessingStatus.RETRY_PENDING : MessageProcessingStatus.FAILED,
        lastErrorCategory: errorCategory,
        nextRetryAt: mayRetry ? new Date(Date.now() + delay) : undefined,
        processingStartedAt: null,
        leaseExpiresAt: null,
        leaseToken: null,
      },
    });
  }

  async status(userId: string, workspaceId: string, messageId: string) {
    await this.assertMembership(userId, workspaceId);
    const job = await this.prisma.messageProcessingJob.findFirst({ where: { workspaceId, messageId }, select: { status: true, attemptCount: true, maxAttempts: true, nextRetryAt: true, lastErrorCategory: true, processingStartedAt: true, leaseExpiresAt: true, completedAt: true, createdAt: true, updatedAt: true } });
    if (!job) throw new NotFoundException('Processing job not found');
    return job;
  }

  async failed(userId: string, workspaceId: string, query: ListFailedProcessingQueryDto) {
    await this.assertAdministrator(userId, workspaceId);
    const where = { workspaceId, status: MessageProcessingStatus.FAILED, ...(query.errorCategory ? { lastErrorCategory: query.errorCategory } : {}) };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.messageProcessingJob.findMany({ where, select: { id: true, messageId: true, status: true, attemptCount: true, maxAttempts: true, lastErrorCategory: true, createdAt: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.messageProcessingJob.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async retry(userId: string, workspaceId: string, messageId: string) {
    await this.assertAdministrator(userId, workspaceId);
    const job = await this.prisma.messageProcessingJob.findFirst({ where: { workspaceId, messageId }, select: { id: true, status: true } });
    if (!job) throw new NotFoundException('Processing job not found');
    if (job.status !== MessageProcessingStatus.FAILED) throw new ConflictException('Only failed processing jobs can be retried');
    const changed = await this.prisma.messageProcessingJob.updateMany({ where: { id: job.id, workspaceId, status: MessageProcessingStatus.FAILED }, data: { status: MessageProcessingStatus.PENDING, attemptCount: 0, nextRetryAt: new Date(), lastErrorCategory: null, processingStartedAt: null, leaseExpiresAt: null, completedAt: null } });
    if (!changed.count) throw new ConflictException('Processing job state changed; retry it again');
    return this.prisma.messageProcessingJob.findUnique({ where: { id: job.id } });
  }

  private async assertMembership(userId: string, workspaceId: string) {
    const member = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!member || member.status !== 'ACTIVE') throw new NotFoundException('Workspace not found');
    return member;
  }

  private async assertAdministrator(userId: string, workspaceId: string) {
    const member = await this.assertMembership(userId, workspaceId);
    if (member.role !== 'OWNER' && member.role !== 'ADMIN') throw new ForbiddenException('You do not have permission to inspect processing failures');
  }
}
