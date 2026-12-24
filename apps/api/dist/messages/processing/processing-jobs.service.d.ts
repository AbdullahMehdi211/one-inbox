import { Prisma } from '@prisma/client';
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
export declare class ProcessingJobsService {
    private readonly prisma;
    private readonly settings;
    constructor(prisma: PrismaService, settings: ProcessingSettings);
    enqueue(tx: Prisma.TransactionClient, workspaceId: string, messageId: string): Prisma.Prisma__MessageProcessingJobClient<{
        id: string;
        status: import("@prisma/client").$Enums.MessageProcessingStatus;
        createdAt: Date;
        updatedAt: Date;
        workspaceId: string;
        messageId: string;
        attemptCount: number;
        maxAttempts: number;
        nextRetryAt: Date;
        lastErrorCategory: string | null;
        processingStartedAt: Date | null;
        leaseExpiresAt: Date | null;
        leaseToken: string | null;
        completedAt: Date | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs, Prisma.PrismaClientOptions>;
    claimNext(): Promise<ClaimedProcessingJob | null>;
    renewLease(job: ClaimedProcessingJob): Promise<boolean>;
    complete(job: ClaimedProcessingJob): Promise<boolean>;
    failAttempt(job: ClaimedProcessingJob, errorCategory: string, retryable: boolean): Promise<void>;
    status(userId: string, workspaceId: string, messageId: string): Promise<{
        status: import("@prisma/client").$Enums.MessageProcessingStatus;
        createdAt: Date;
        updatedAt: Date;
        attemptCount: number;
        maxAttempts: number;
        nextRetryAt: Date;
        lastErrorCategory: string | null;
        processingStartedAt: Date | null;
        leaseExpiresAt: Date | null;
        completedAt: Date | null;
    }>;
    failed(userId: string, workspaceId: string, query: ListFailedProcessingQueryDto): Promise<{
        data: {
            id: string;
            status: import("@prisma/client").$Enums.MessageProcessingStatus;
            createdAt: Date;
            updatedAt: Date;
            messageId: string;
            attemptCount: number;
            maxAttempts: number;
            lastErrorCategory: string | null;
        }[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    retry(userId: string, workspaceId: string, messageId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.MessageProcessingStatus;
        createdAt: Date;
        updatedAt: Date;
        workspaceId: string;
        messageId: string;
        attemptCount: number;
        maxAttempts: number;
        nextRetryAt: Date;
        lastErrorCategory: string | null;
        processingStartedAt: Date | null;
        leaseExpiresAt: Date | null;
        leaseToken: string | null;
        completedAt: Date | null;
    } | null>;
    private assertMembership;
    private assertAdministrator;
}
export {};
