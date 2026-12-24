import { ProcessingJobsService } from './processing-jobs.service';
import { ListFailedProcessingQueryDto } from './list-failed-processing-query.dto';
export declare class ProcessingController {
    private readonly processing;
    constructor(processing: ProcessingJobsService);
    status(request: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string): Promise<{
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
    failed(request: {
        user: {
            id: string;
        };
    }, workspaceId: string, query: ListFailedProcessingQueryDto): Promise<{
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
    retry(request: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string): Promise<{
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
}
