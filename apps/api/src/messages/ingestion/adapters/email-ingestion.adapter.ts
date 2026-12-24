import { BadRequestException, Injectable } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { MessageSource } from '../../dto/create-message.dto';
import { IngestionAdapter } from '../interfaces/ingestion-adapter.interface';
import { CreateMessageDto } from '../../dto/create-message.dto';
import { allowOnlyKeys, objectPayload, timestamp, validateMessage } from './adapter-validation';

@Injectable()
export class EmailIngestionAdapter implements IngestionAdapter {
  readonly source = MessageSource.EMAIL;
  async adapt(payload: unknown): Promise<CreateMessageDto> {
    const input = objectPayload(payload);
    allowOnlyKeys(input, ['from', 'to', 'subject', 'body', 'id', 'receivedAt', 'metadata']);
    if (typeof input.from !== 'string' || typeof input.body !== 'string' || input.to === undefined) throw new BadRequestException('Invalid ingestion payload');
    if (Array.isArray(input.to) && (!input.to.length || input.to.some((item) => typeof item !== 'string'))) throw new BadRequestException('Invalid ingestion payload');
    if (input.to !== undefined && !Array.isArray(input.to) && typeof input.to !== 'string') throw new BadRequestException('Invalid ingestion payload');
    const recipients = Array.isArray(input.to) ? input.to : typeof input.to === 'string' ? input.to.split(',') : [];
    if (!isEmail(input.from) || recipients.length > 20 || recipients.some((recipient) => !isEmail(recipient.trim()))) throw new BadRequestException('Invalid ingestion payload');
    return validateMessage({ sender: input.from, recipient: Array.isArray(input.to) ? input.to.join(', ') : input.to, subject: input.subject, content: input.body, externalId: input.id, receivedAt: timestamp(input.receivedAt), metadata: input.metadata }, this.source);
  }
}
