import { StreamableFile } from '@nestjs/common';
import type { IncomingAttachment } from './attachments/attachments.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { ClassificationService } from './classification/classification.service';
import { ReviewMessageDto } from './dto/review-message.dto';
import { AssignMessageDto } from './dto/assign-message.dto';
import { ListMessageActivitiesQueryDto } from './dto/list-message-activities-query.dto';
import { AttachmentsService } from './attachments/attachments.service';
import { IngestionRouterService } from './ingestion/ingestion-router.service';
import { MessageSource } from './dto/create-message.dto';
export declare class MessagesController {
    private readonly messagesService;
    private readonly classificationService;
    private readonly attachments;
    private readonly ingestion;
    constructor(messagesService: MessagesService, classificationService: ClassificationService, attachments: AttachmentsService, ingestion: IngestionRouterService);
    ingestMessage(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, source: MessageSource, contentType: string | undefined, payload: unknown): Promise<{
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
            rawPayload: import("@prisma/client/runtime/library").JsonValue | null;
            assignedToId: string | null;
            reviewedById: string | null;
            receivedAt: Date;
            reviewedAt: Date | null;
        };
    }>;
    uploadAttachment(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string, file: IncomingAttachment): Promise<{
        id: string;
        createdAt: Date;
        messageId: string;
        extension: string;
        mimeType: string;
        originalFilename: string;
        sizeBytes: number;
        storageProvider: string;
        uploadedById: string | null;
    }>;
    listAttachments(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string): Promise<{
        id: string;
        createdAt: Date;
        messageId: string;
        extension: string;
        mimeType: string;
        originalFilename: string;
        sizeBytes: number;
        storageProvider: string;
        uploadedById: string | null;
    }[]>;
    downloadAttachment(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string, attachmentId: string, response: {
        setHeader(name: string, value: string): void;
    }): Promise<StreamableFile>;
    deleteAttachment(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string, attachmentId: string): Promise<{
        message: string;
    }>;
    classify(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string): Promise<{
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
    review(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string, dto: ReviewMessageDto): Promise<({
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
    }) | null>;
    assign(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string, dto: AssignMessageDto): Promise<({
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
        rawPayload: import("@prisma/client/runtime/library").JsonValue | null;
        assignedToId: string | null;
        reviewedById: string | null;
        receivedAt: Date;
        reviewedAt: Date | null;
    }) | null>;
    findAssigned(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, query: ListMessagesQueryDto): Promise<{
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
    findAll(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, query: ListMessagesQueryDto): Promise<{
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
    findOne(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string): Promise<{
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
    activities(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, messageId: string, query: ListMessageActivitiesQueryDto): Promise<{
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
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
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
    create(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, dto: CreateMessageDto): Promise<{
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
            rawPayload: import("@prisma/client/runtime/library").JsonValue | null;
            assignedToId: string | null;
            reviewedById: string | null;
            receivedAt: Date;
            reviewedAt: Date | null;
        };
    }>;
}
