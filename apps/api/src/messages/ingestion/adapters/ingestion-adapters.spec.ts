import { ApiIngestionAdapter } from './api-ingestion.adapter';
import { EmailIngestionAdapter } from './email-ingestion.adapter';
import { SmsIngestionAdapter } from './sms-ingestion.adapter';
import { WebUploadIngestionAdapter } from './web-upload-ingestion.adapter';
import { WhatsappIngestionAdapter } from './whatsapp-ingestion.adapter';
import { IngestionRouterService } from '../ingestion-router.service';
import { MessageSource } from '@prisma/client';

describe('ingestion adapters', () => {
  it('maps simulated WhatsApp payloads including Unix timestamps and media metadata', async () => {
    const dto = await new WhatsappIngestionAdapter().adapt({ from: '+923001112233', text: 'Salam', id: 'wa-1', timestamp: 1_800_000_000, media: { kind: 'image' } });
    expect(dto).toMatchObject({ source: MessageSource.WHATSAPP, sender: '+923001112233', content: 'Salam', externalId: 'wa-1', receivedAt: expect.any(String), metadata: { media: { kind: 'image' } } });
  });
  it('accepts WhatsApp text messages when optional media metadata is absent', async () => {
    await expect(new WhatsappIngestionAdapter().adapt({ from: '+923001112233', text: 'Salam' })).resolves.toMatchObject({ content: 'Salam', metadata: undefined });
  });
  it('rejects unrecognized email headers rather than silently accepting unexpected payload fields', async () => {
    await expect(new EmailIngestionAdapter().adapt({ from: 'a@example.com', to: ['b@example.com'], subject: 'S', body: 'B', id: 'e-1', headers: { authorization: 'secret' } })).rejects.toThrow();
  });
  it('maps email subject/body/recipients', async () => {
    const dto = await new EmailIngestionAdapter().adapt({ from: 'a@example.com', to: ['b@example.com'], subject: 'S', body: 'B', id: 'e-1' });
    expect(dto).toMatchObject({ source: MessageSource.EMAIL, sender: 'a@example.com', recipient: 'b@example.com', subject: 'S', content: 'B', externalId: 'e-1' });
    expect(dto.metadata).toBeUndefined();
  });
  it('maps SMS and validates malformed timestamps and empty text', async () => {
    await expect(new SmsIngestionAdapter().adapt({ from: '123', text: 'hi', id: 's1', timestamp: 'not-time' })).rejects.toThrow();
    await expect(new SmsIngestionAdapter().adapt({ from: '123', text: '  ' })).rejects.toThrow();
  });
  it('supports structured API and web-upload message metadata', async () => {
    expect((await new ApiIngestionAdapter().adapt({ content: 'API message' })).source).toBe(MessageSource.API);
    expect((await new WebUploadIngestionAdapter().adapt({ id: 'upload-1', mediaUrl: '/attachment' })).type).toBe('DOCUMENT');
  });
  it('rejects missing required channel fields and unsupported or unexpected input', async () => {
    await expect(new WhatsappIngestionAdapter().adapt({ text: 'hello' })).rejects.toThrow();
    await expect(new EmailIngestionAdapter().adapt({ from: 'bad', to: ['a@example.test'], body: 'hello' })).rejects.toThrow();
    await expect(new SmsIngestionAdapter().adapt({ from: '+1', text: ' ' })).rejects.toThrow();
    await expect(new WebUploadIngestionAdapter().adapt({ content: 'metadata only' })).rejects.toThrow();
    await expect(new ApiIngestionAdapter().adapt({ content: 'valid', injected: { workspaceId: 'other' } })).rejects.toThrow();
  });
  it('rejects malformed, oversized, or excessively nested metadata and timestamps', async () => {
    await expect(new ApiIngestionAdapter().adapt({ content: 'valid', metadata: [] })).rejects.toThrow();
    await expect(new ApiIngestionAdapter().adapt({ content: 'valid', metadata: { large: 'x'.repeat(16_500) } })).rejects.toThrow();
    let metadata: Record<string, unknown> = { value: true };
    for (let depth = 0; depth < 9; depth += 1) metadata = { nested: metadata };
    await expect(new ApiIngestionAdapter().adapt({ content: 'valid', metadata })).rejects.toThrow();
    await expect(new WhatsappIngestionAdapter().adapt({ from: '1', text: 'hi', timestamp: 1e99 })).rejects.toThrow();
  });
  it('retains Unicode and Roman Urdu text without altering its content', async () => {
    const text = 'السلام علیکم — mujhay madad chahiye';
    expect((await new SmsIngestionAdapter().adapt({ from: '+92 300', text })).content).toBe(text);
  });
  it('routes parsed input to the existing message create workflow', async () => {
    const messages = { create: jest.fn().mockResolvedValue({ data: { id: 'm1' } }) } as any;
    const router = new IngestionRouterService(messages, new ApiIngestionAdapter(), new WhatsappIngestionAdapter(), new EmailIngestionAdapter(), new SmsIngestionAdapter(), new WebUploadIngestionAdapter());
    await router.ingest('authenticated-user', 'workspace-from-route', MessageSource.SMS, { from: '123', text: 'hello' });
    expect(messages.create).toHaveBeenCalledWith('authenticated-user', 'workspace-from-route', expect.objectContaining({ source: MessageSource.SMS, content: 'hello' }));
  });
  it('rejects attempts to supply workspace ownership or user identity in payloads', async () => {
    await expect(new ApiIngestionAdapter().adapt({ content: 'hi', workspaceId: 'other', userId: 'other' })).rejects.toThrow();
  });
});
