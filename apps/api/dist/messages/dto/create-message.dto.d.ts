export declare enum MessageSource {
    WHATSAPP = "WHATSAPP",
    EMAIL = "EMAIL",
    SMS = "SMS",
    WEB_UPLOAD = "WEB_UPLOAD",
    API = "API"
}
export declare enum MessageType {
    TEXT = "TEXT",
    VOICE = "VOICE",
    IMAGE = "IMAGE",
    DOCUMENT = "DOCUMENT"
}
export declare class CreateMessageDto {
    source: MessageSource;
    type?: MessageType;
    departmentId?: string;
    sender?: string;
    subject?: string;
    content?: string;
    recipient?: string;
    originalLanguage?: string;
    receivedAt?: string;
    metadata?: Record<string, unknown>;
    mediaUrl?: string;
    externalId?: string;
}
