import { BadRequestException, Injectable } from '@nestjs/common';
import { MessageSource } from '../../dto/create-message.dto';
import { IngestionAdapter } from '../interfaces/ingestion-adapter.interface';
import { CreateMessageDto } from '../../dto/create-message.dto';
import { allowOnlyKeys, objectPayload, timestamp, validateMessage } from './adapter-validation';

@Injectable()
export class WhatsappIngestionAdapter implements IngestionAdapter {
  readonly source = MessageSource.WHATSAPP;
  async adapt(payload: unknown): Promise<CreateMessageDto> {
    const input = objectPayload(payload);
    allowOnlyKeys(input, ['from', 'text', 'id', 'timestamp', 'media']);
    if (typeof input.from !== 'string' || typeof input.text !== 'string') throw new BadRequestException('Invalid ingestion payload');
    return validateMessage({ sender: input.from, content: input.text, externalId: input.id, receivedAt: timestamp(input.timestamp), metadata: input.media === undefined ? undefined : { media: input.media } }, this.source);
  }
}
