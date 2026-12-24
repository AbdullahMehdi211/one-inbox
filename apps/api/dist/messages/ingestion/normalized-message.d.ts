import { MessageSource, MessageType, Prisma } from '@prisma/client';
import { CreateMessageDto } from '../dto/create-message.dto';
export interface NormalizedMessage {
    source: MessageSource;
    type: MessageType;
    sender: string | null;
    subject: string | null;
    content: string | null;
    externalId: string | null;
    receivedAt: Date;
    metadata: Prisma.InputJsonObject;
}
export declare function normalizeMessage(dto: CreateMessageDto): NormalizedMessage;
