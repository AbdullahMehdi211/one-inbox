"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var MessageProcessingWorker_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageProcessingWorker = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const classification_service_1 = require("../classification/classification.service");
const processing_jobs_service_1 = require("./processing-jobs.service");
const processing_settings_service_1 = require("./processing-settings.service");
let MessageProcessingWorker = MessageProcessingWorker_1 = class MessageProcessingWorker {
    prisma;
    jobs;
    classifier;
    settings;
    logger = new common_1.Logger(MessageProcessingWorker_1.name);
    timer;
    polling = false;
    stopping = false;
    currentPoll;
    constructor(prisma, jobs, classifier, settings) {
        this.prisma = prisma;
        this.jobs = jobs;
        this.classifier = classifier;
        this.settings = settings;
    }
    onModuleInit() {
        if (!this.settings.enabled)
            return;
        this.timer = setInterval(() => { void this.poll(); }, this.settings.pollIntervalMs);
        this.timer.unref?.();
        void this.poll();
    }
    async onModuleDestroy() {
        this.stopping = true;
        if (this.timer)
            clearInterval(this.timer);
        await this.currentPoll;
    }
    async poll() {
        if (this.polling || this.stopping || !this.settings.enabled)
            return;
        this.polling = true;
        this.currentPoll = this.runPoll();
        await this.currentPoll;
    }
    async runPoll() {
        try {
            await Promise.all(Array.from({ length: this.settings.concurrency }, () => this.processOne()));
        }
        catch {
            this.logger.warn(JSON.stringify({ event: 'message_processing_poll', outcome: 'failure', errorCategory: 'database_unavailable' }));
        }
        finally {
            this.polling = false;
            this.currentPoll = undefined;
        }
    }
    async processOne() {
        if (this.stopping)
            return false;
        let job;
        try {
            job = await this.jobs.claimNext();
        }
        catch {
            this.logger.warn(JSON.stringify({ event: 'message_processing_claim', outcome: 'failure', errorCategory: 'database_unavailable' }));
            return false;
        }
        if (!job)
            return false;
        const heartbeat = setInterval(() => {
            void this.jobs.renewLease(job).then((renewed) => {
                if (!renewed)
                    this.logger.warn(JSON.stringify({ event: 'message_processing_lease', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'lost' }));
            }).catch(() => this.logger.warn(JSON.stringify({ event: 'message_processing_lease', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'renewal_failed', errorCategory: 'database_unavailable' })));
        }, Math.max(1000, Math.floor(this.settings.jobLeaseMs / 3)));
        heartbeat.unref?.();
        try {
            const message = await this.prisma.inboxMessage.findFirst({ where: { id: job.messageId, workspaceId: job.workspaceId }, select: { status: true } });
            if (!message) {
                await this.jobs.failAttempt(job, 'message_missing', false);
                return true;
            }
            if (message.status !== client_1.MessageStatus.RECEIVED) {
                await this.jobs.complete(job);
                return true;
            }
            await this.classifier.classify(null, job.workspaceId, job.messageId, { jobId: job.id, leaseToken: job.leaseToken, leaseMs: this.settings.jobLeaseMs });
            const completed = await this.jobs.complete(job);
            if (!completed)
                return true;
            this.logger.log(JSON.stringify({ event: 'message_processing', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'completed', attempt: job.attemptCount }));
        }
        catch (error) {
            const status = error instanceof common_1.HttpException ? error.getStatus() : undefined;
            if (status === 409) {
                this.logger.warn(JSON.stringify({ event: 'message_processing_lease', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'stale_worker_ignored' }));
                return true;
            }
            const retryable = status === 503 || status === undefined;
            const category = status === 503 ? 'classification_unavailable' : status === 502 ? 'classification_invalid' : status === 404 ? 'message_or_workspace_missing' : status === undefined ? 'database_or_worker_error' : 'classification_rejected';
            try {
                await this.jobs.failAttempt(job, category, retryable);
            }
            catch {
                this.logger.warn(JSON.stringify({ event: 'message_processing', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'failure_recording_failed', errorCategory: 'database_unavailable' }));
            }
            this.logger.warn(JSON.stringify({ event: 'message_processing', workspaceId: job.workspaceId, messageId: job.messageId, outcome: 'failure', errorCategory: category, attempt: job.attemptCount }));
        }
        finally {
            clearInterval(heartbeat);
        }
        return true;
    }
};
exports.MessageProcessingWorker = MessageProcessingWorker;
exports.MessageProcessingWorker = MessageProcessingWorker = MessageProcessingWorker_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, processing_jobs_service_1.ProcessingJobsService, classification_service_1.ClassificationService, processing_settings_service_1.ProcessingSettings])
], MessageProcessingWorker);
//# sourceMappingURL=message-processing.worker.js.map