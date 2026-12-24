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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessingJobsService = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const processing_settings_service_1 = require("./processing-settings.service");
let ProcessingJobsService = class ProcessingJobsService {
    prisma;
    settings;
    constructor(prisma, settings) {
        this.prisma = prisma;
        this.settings = settings;
    }
    enqueue(tx, workspaceId, messageId) {
        return tx.messageProcessingJob.create({ data: { workspaceId, messageId, maxAttempts: this.settings.maxAttempts } });
    }
    async claimNext() {
        await this.prisma.$executeRaw(client_1.Prisma.sql `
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
        const leaseToken = (0, node_crypto_1.randomUUID)();
        const rows = await this.prisma.$queryRaw(client_1.Prisma.sql `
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
    async renewLease(job) {
        const result = await this.prisma.messageProcessingJob.updateMany({
            where: { id: job.id, status: client_1.MessageProcessingStatus.PROCESSING, leaseToken: job.leaseToken, leaseExpiresAt: { gt: new Date() } },
            data: { leaseExpiresAt: new Date(Date.now() + this.settings.jobLeaseMs) },
        });
        return result.count === 1;
    }
    async complete(job) {
        const result = await this.prisma.messageProcessingJob.updateMany({
            where: { id: job.id, status: client_1.MessageProcessingStatus.PROCESSING, leaseToken: job.leaseToken },
            data: { status: client_1.MessageProcessingStatus.COMPLETED, completedAt: new Date(), leaseExpiresAt: null, leaseToken: null, lastErrorCategory: null },
        });
        return result.count === 1;
    }
    async failAttempt(job, errorCategory, retryable) {
        const mayRetry = retryable && job.attemptCount < job.maxAttempts;
        const delay = Math.min(this.settings.initialRetryDelayMs * 2 ** Math.max(0, job.attemptCount - 1), this.settings.maxRetryDelayMs);
        await this.prisma.messageProcessingJob.updateMany({
            where: { id: job.id, status: client_1.MessageProcessingStatus.PROCESSING, leaseToken: job.leaseToken },
            data: {
                status: mayRetry ? client_1.MessageProcessingStatus.RETRY_PENDING : client_1.MessageProcessingStatus.FAILED,
                lastErrorCategory: errorCategory,
                nextRetryAt: mayRetry ? new Date(Date.now() + delay) : undefined,
                processingStartedAt: null,
                leaseExpiresAt: null,
                leaseToken: null,
            },
        });
    }
    async status(userId, workspaceId, messageId) {
        await this.assertMembership(userId, workspaceId);
        const job = await this.prisma.messageProcessingJob.findFirst({ where: { workspaceId, messageId }, select: { status: true, attemptCount: true, maxAttempts: true, nextRetryAt: true, lastErrorCategory: true, processingStartedAt: true, leaseExpiresAt: true, completedAt: true, createdAt: true, updatedAt: true } });
        if (!job)
            throw new common_1.NotFoundException('Processing job not found');
        return job;
    }
    async failed(userId, workspaceId, query) {
        await this.assertAdministrator(userId, workspaceId);
        const where = { workspaceId, status: client_1.MessageProcessingStatus.FAILED, ...(query.errorCategory ? { lastErrorCategory: query.errorCategory } : {}) };
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const [data, total] = await this.prisma.$transaction([
            this.prisma.messageProcessingJob.findMany({ where, select: { id: true, messageId: true, status: true, attemptCount: true, maxAttempts: true, lastErrorCategory: true, createdAt: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
            this.prisma.messageProcessingJob.count({ where }),
        ]);
        return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }
    async retry(userId, workspaceId, messageId) {
        await this.assertAdministrator(userId, workspaceId);
        const job = await this.prisma.messageProcessingJob.findFirst({ where: { workspaceId, messageId }, select: { id: true, status: true } });
        if (!job)
            throw new common_1.NotFoundException('Processing job not found');
        if (job.status !== client_1.MessageProcessingStatus.FAILED)
            throw new common_1.ConflictException('Only failed processing jobs can be retried');
        const changed = await this.prisma.messageProcessingJob.updateMany({ where: { id: job.id, workspaceId, status: client_1.MessageProcessingStatus.FAILED }, data: { status: client_1.MessageProcessingStatus.PENDING, attemptCount: 0, nextRetryAt: new Date(), lastErrorCategory: null, processingStartedAt: null, leaseExpiresAt: null, completedAt: null } });
        if (!changed.count)
            throw new common_1.ConflictException('Processing job state changed; retry it again');
        return this.prisma.messageProcessingJob.findUnique({ where: { id: job.id } });
    }
    async assertMembership(userId, workspaceId) {
        const member = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
        if (!member || member.status !== 'ACTIVE')
            throw new common_1.NotFoundException('Workspace not found');
        return member;
    }
    async assertAdministrator(userId, workspaceId) {
        const member = await this.assertMembership(userId, workspaceId);
        if (member.role !== 'OWNER' && member.role !== 'ADMIN')
            throw new common_1.ForbiddenException('You do not have permission to inspect processing failures');
    }
};
exports.ProcessingJobsService = ProcessingJobsService;
exports.ProcessingJobsService = ProcessingJobsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, processing_settings_service_1.ProcessingSettings])
], ProcessingJobsService);
//# sourceMappingURL=processing-jobs.service.js.map