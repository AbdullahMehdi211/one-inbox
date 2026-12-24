import { PrismaService } from '../../prisma/prisma.service';
import { MessageActivityService } from '../activity/message-activity.service';
import type { StorageProvider } from '../storage/storage.types';
export interface IncomingAttachment {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
}
export declare class AttachmentsService {
    private readonly prisma;
    private readonly activity;
    private readonly storage;
    private readonly logger;
    constructor(prisma: PrismaService, activity: MessageActivityService, storage: StorageProvider);
    private assertMessage;
    private validate;
    upload(userId: string, workspaceId: string, messageId: string, file: IncomingAttachment): Promise<{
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
    list(userId: string, workspaceId: string, messageId: string): Promise<{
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
    download(userId: string, workspaceId: string, messageId: string, attachmentId: string): Promise<{
        data: Buffer<ArrayBufferLike>;
        mimeType: string;
        originalFilename: string;
        storageKey: string;
    }>;
    delete(userId: string, workspaceId: string, messageId: string, attachmentId: string): Promise<{
        message: string;
    }>;
}
