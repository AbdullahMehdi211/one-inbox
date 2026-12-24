import { MessageSource } from '../dto/create-message.dto';
import { MessagesService } from '../messages.service';
import { ApiIngestionAdapter } from './adapters/api-ingestion.adapter';
import { EmailIngestionAdapter } from './adapters/email-ingestion.adapter';
import { SmsIngestionAdapter } from './adapters/sms-ingestion.adapter';
import { WebUploadIngestionAdapter } from './adapters/web-upload-ingestion.adapter';
import { WhatsappIngestionAdapter } from './adapters/whatsapp-ingestion.adapter';
export declare class IngestionRouterService {
    private readonly messages;
    private readonly logger;
    private readonly adapters;
    constructor(messages: MessagesService, api: ApiIngestionAdapter, whatsapp: WhatsappIngestionAdapter, email: EmailIngestionAdapter, sms: SmsIngestionAdapter, webUpload: WebUploadIngestionAdapter);
    ingest(userId: string, workspaceId: string, source: MessageSource, payload: unknown): Promise<{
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
