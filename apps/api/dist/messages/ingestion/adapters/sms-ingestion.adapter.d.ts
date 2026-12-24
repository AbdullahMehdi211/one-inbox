import { MessageSource } from '../../dto/create-message.dto';
import { IngestionAdapter } from '../interfaces/ingestion-adapter.interface';
import { CreateMessageDto } from '../../dto/create-message.dto';
export declare class SmsIngestionAdapter implements IngestionAdapter {
    readonly source = MessageSource.SMS;
    adapt(payload: unknown): Promise<CreateMessageDto>;
}
