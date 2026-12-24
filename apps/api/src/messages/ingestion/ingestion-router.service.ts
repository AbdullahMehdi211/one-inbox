import { HttpException, Injectable, BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MessageSource } from '../dto/create-message.dto';
import { MessagesService } from '../messages.service';
import { ApiIngestionAdapter } from './adapters/api-ingestion.adapter';
import { EmailIngestionAdapter } from './adapters/email-ingestion.adapter';
import { SmsIngestionAdapter } from './adapters/sms-ingestion.adapter';
import { WebUploadIngestionAdapter } from './adapters/web-upload-ingestion.adapter';
import { WhatsappIngestionAdapter } from './adapters/whatsapp-ingestion.adapter';

@Injectable()
export class IngestionRouterService {
  private readonly logger = new Logger(IngestionRouterService.name);
  private readonly adapters: Map<MessageSource, { adapt(payload: unknown): Promise<import('../dto/create-message.dto').CreateMessageDto> }>;
  constructor(private readonly messages: MessagesService, api: ApiIngestionAdapter, whatsapp: WhatsappIngestionAdapter, email: EmailIngestionAdapter, sms: SmsIngestionAdapter, webUpload: WebUploadIngestionAdapter) {
    this.adapters = new Map<MessageSource, { adapt(payload: unknown): Promise<import('../dto/create-message.dto').CreateMessageDto> }>([[api.source, api], [whatsapp.source, whatsapp], [email.source, email], [sms.source, sms], [webUpload.source, webUpload]]);
  }
  async ingest(userId: string, workspaceId: string, source: MessageSource, payload: unknown) {
    const correlationId = randomUUID();
    const startedAt = Date.now();
    const adapter = this.adapters.get(source);
    if (!adapter) throw new BadRequestException('Unsupported ingestion source');
    try {
      const result = await this.messages.create(userId, workspaceId, await adapter.adapt(payload));
      const messageId = result && typeof result === 'object' && 'data' in result && result.data && typeof result.data === 'object' && 'id' in result.data ? result.data.id : undefined;
      this.logger.log(JSON.stringify({ event: 'message_ingestion', correlationId, workspaceId, source, outcome: 'success', ...(typeof messageId === 'string' ? { messageId } : {}), durationMs: Date.now() - startedAt }));
      return result;
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 500;
      const category = status === 400 ? 'validation' : status === 401 ? 'authentication' : status === 403 ? 'authorization' : status === 404 ? 'not_found' : status === 409 ? 'duplicate' : status >= 500 ? 'internal' : 'request';
      this.logger.warn(JSON.stringify({ event: 'message_ingestion', correlationId, workspaceId, source, outcome: 'failure', errorCategory: category, durationMs: Date.now() - startedAt }));
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Message ingestion failed');
    }
  }
}
