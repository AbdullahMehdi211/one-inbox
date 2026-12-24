import { Injectable } from '@nestjs/common';
import { MessageSource } from '../../dto/create-message.dto';
import { IngestionAdapter } from '../interfaces/ingestion-adapter.interface';
import { CreateMessageDto } from '../../dto/create-message.dto';
import { allowOnlyKeys, objectPayload, validateMessage } from './adapter-validation';

@Injectable()
export class ApiIngestionAdapter implements IngestionAdapter {
  readonly source = MessageSource.API;
  async adapt(payload: unknown): Promise<CreateMessageDto> {
    const input = objectPayload(payload);
    allowOnlyKeys(input, ['type', 'departmentId', 'sender', 'subject', 'content', 'recipient', 'originalLanguage', 'receivedAt', 'metadata', 'mediaUrl', 'externalId']);
    return validateMessage(input, this.source);
  }
}
