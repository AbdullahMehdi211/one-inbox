import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { ReviewMessageDto } from './dto/review-message.dto';
import { AssignMessageDto } from './dto/assign-message.dto';
import { MessageActivityService } from './activity/message-activity.service';
import { ListMessageActivitiesQueryDto } from './dto/list-message-activities-query.dto';
import { MessageIngestionService } from './ingestion/message-ingestion.service';
import { ProcessingJobsService } from './processing/processing-jobs.service';
export declare class MessagesService {
    private readonly prisma;
    private readonly activities;
    private readonly ingestion;
    private readonly processingJobs;
    constructor(prisma: PrismaService, activities: MessageActivityService, ingestion: MessageIngestionService, processingJobs: ProcessingJobsService);
    private assertWorkspaceMembership;
    findActivities(userId: string, workspaceId: string, messageId: string, query: ListMessageActivitiesQueryDto): Promise<{
        data: ({
            performedBy: {
                id: string;
                email: string;
                name: string;
            } | null;
        } & {
            id: string;
            createdAt: Date;
            workspaceId: string;
            description: string;
            action: import("@prisma/client").$Enums.MessageActivityAction;
            metadata: Prisma.JsonValue | null;
            messageId: string;
            performedById: string | null;
        })[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    findAll(userId: string, workspaceId: string, query: ListMessagesQueryDto): Promise<{
        data: {
            processing: {
                status: import("@prisma/client").$Enums.MessageProcessingStatus;
            } | null;
            department: {
                id: string;
                name: string;
            } | null;
            id: string;
            status: import("@prisma/client").$Enums.MessageStatus;
            createdAt: Date;
            subject: string | null;
            departmentId: string | null;
            source: import("@prisma/client").$Enums.MessageSource;
            type: import("@prisma/client").$Enums.MessageType;
            sender: string | null;
            content: string | null;
            externalId: string | null;
            classificationConfidence: number | null;
            assignedToId: string | null;
            receivedAt: Date;
            assignedTo: {
                id: string;
                email: string;
                name: string;
            } | null;
        }[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
    }>;
    findAssigned(userId: string, workspaceId: string, query: ListMessagesQueryDto): Promise<{
        data: {
            processing: {
                status: import("@prisma/client").$Enums.MessageProcessingStatus;
            } | null;
            department: {
                id: string;
                name: string;
            } | null;
            id: string;
            status: import("@prisma/client").$Enums.MessageStatus;
            createdAt: Date;
            subject: string | null;
            departmentId: string | null;
            source: import("@prisma/client").$Enums.MessageSource;
            type: import("@prisma/client").$Enums.MessageType;
            sender: string | null;
            content: string | null;
            externalId: string | null;
            classificationConfidence: number | null;
            assignedToId: string | null;
            receivedAt: Date;
            assignedTo: {
                id: string;
                email: string;
                name: string;
            } | null;
        }[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
    }>;
    private queryInbox;
    findOne(userId: string, workspaceId: string, messageId: string): Promise<{
        department: {
            id: string;
            name: string;
        } | null;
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
        externalId: string | null;
        classificationConfidence: number | null;
        classificationReason: string | null;
        assignedToId: string | null;
        reviewedById: string | null;
        receivedAt: Date;
        reviewedAt: Date | null;
        assignedTo: {
            id: string;
            email: string;
            name: string;
        } | null;
    }>;
    assign(userId: string, workspaceId: string, messageId: string, dto: AssignMessageDto): Promise<({
        department: {
            id: string;
            name: string;
        } | null;
        assignedTo: {
            id: string;
            email: string;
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
        rawPayload: Prisma.JsonValue | null;
        assignedToId: string | null;
        reviewedById: string | null;
        receivedAt: Date;
        reviewedAt: Date | null;
    }) | null>;
    review(userId: string, workspaceId: string, messageId: string, dto: ReviewMessageDto): Promise<({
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
        rawPayload: Prisma.JsonValue | null;
        assignedToId: string | null;
        reviewedById: string | null;
        receivedAt: Date;
        reviewedAt: Date | null;
    }) | null>;
    create(userId: string, workspaceId: string, dto: CreateMessageDto): Promise<{
        message: string;
        data: {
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
            rawPayload: Prisma.JsonValue | null;
            assignedToId: string | null;
            reviewedById: string | null;
            receivedAt: Date;
            reviewedAt: Date | null;
        };
    }>;
}
