import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import type { ClassificationProvider } from './classification.types';
import { MessageActivityService } from '../activity/message-activity.service';
export declare class ClassificationService {
    private readonly prisma;
    private readonly config;
    private readonly provider;
    private readonly activities;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, provider: ClassificationProvider, activities: MessageActivityService);
    classify(userId: string | null, workspaceId: string, messageId: string, lease?: {
        jobId: string;
        leaseToken: string;
        leaseMs: number;
    }): Promise<{
        department: {
            id: string;
            name: string;
        } | null;
    } & {
        id: string;
        status: import("@prisma/client").$Enums.MessageStatus;
        createdAt: Date;
        updatedAt: Date;
        subject: string | null;
        workspaceId: string;
        departmentId: string | null;
        source: import("@prisma/client").$Enums.MessageSource;
        type: import("@prisma/client").$Enums.MessageType;
        sender: string | null;
        content: string | null;
        mediaUrl: string | null;
        externalId: string | null;
        classificationConfidence: number | null;
        classificationReason: string | null;
        rawPayload: import("@prisma/client/runtime/library").JsonValue | null;
        assignedToId: string | null;
        reviewedById: string | null;
        receivedAt: Date;
        reviewedAt: Date | null;
    }>;
    private isValidResult;
}
