import { UnsupportedMediaTypeException } from '@nestjs/common';
import { MessageSource } from '../dto/create-message.dto';
import { MessagesController } from '../messages.controller';

describe('message ingestion controller', () => {
  const messages = {} as any;
  const classification = {} as any;
  const attachments = {} as any;
  let ingestion: { ingest: jest.Mock };
  let controller: MessagesController;

  beforeEach(() => {
    ingestion = { ingest: jest.fn().mockResolvedValue({ data: { id: 'message-1' } }) };
    controller = new MessagesController(messages, classification, attachments, ingestion as any);
  });

  it('requires JSON and returns a safe 415 for unsupported content types', () => {
    expect(() => controller.ingestMessage({ user: { id: 'jwt-user' } }, 'route-workspace', MessageSource.API, 'text/plain', {})).toThrow(UnsupportedMediaTypeException);
    expect(ingestion.ingest).not.toHaveBeenCalled();
  });

  it('passes authenticated user and URL workspace to the ingestion router', async () => {
    await controller.ingestMessage({ user: { id: 'jwt-user' } }, 'route-workspace', MessageSource.WHATSAPP, 'application/json; charset=utf-8', { from: '+92', text: 'Salam' });
    expect(ingestion.ingest).toHaveBeenCalledWith('jwt-user', 'route-workspace', MessageSource.WHATSAPP, { from: '+92', text: 'Salam' });
  });
});
