import { BadRequestException, Injectable } from '@nestjs/common';
import { MessageSource } from '../../dto/create-message.dto';
import { IngestionAdapter } from '../interfaces/ingestion-adapter.interface';
import { CreateMessageDto } from '../../dto/create-message.dto';
import { allowOnlyKeys, objectPayload, timestamp, validateMessage } from './adapter-validation';

@Injectable()
export class WebUploadIngestionAdapter implements IngestionAdapter {
  readonly source = MessageSource.WEB_UPLOAD;
  async adapt(payload: unknown): Promise<CreateMessageDto> {
    const input = objectPayload(payload);
    allowOnlyKeys(input, ['type', 'sender', 'subject', 'content', 'mediaUrl', 'id', 'receivedAt', 'metadata']);
    if (typeof input.mediaUrl !== 'string' || input.mediaUrl.trim().length === 0) throw new BadRequestException('Invalid ingestion payload');
    return validateMessage({ type: input.type ?? 'DOCUMENT', sender: input.sender, subject: input.subject, content: input.content, mediaUrl: input.mediaUrl, externalId: input.id, receivedAt: timestamp(input.receivedAt), metadata: input.metadata }, this.source);
  }
}
