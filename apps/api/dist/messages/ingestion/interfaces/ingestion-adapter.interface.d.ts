import { CreateMessageDto, MessageSource } from '../../dto/create-message.dto';
export interface IngestionAdapter {
    readonly source: MessageSource;
    adapt(payload: unknown): Promise<CreateMessageDto>;
}
