import { MessageSource } from '../../dto/create-message.dto';
import { IngestionAdapter } from '../interfaces/ingestion-adapter.interface';
import { CreateMessageDto } from '../../dto/create-message.dto';
export declare class WebUploadIngestionAdapter implements IngestionAdapter {
    readonly source = MessageSource.WEB_UPLOAD;
    adapt(payload: unknown): Promise<CreateMessageDto>;
}
