import { CreateMessageDto } from '../../dto/create-message.dto';
export declare function objectPayload(value: unknown): Record<string, unknown>;
export declare function allowOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): void;
export declare function validateMessage(value: Record<string, unknown>, source: CreateMessageDto['source']): Promise<CreateMessageDto>;
export declare function timestamp(value: unknown): string | undefined;
