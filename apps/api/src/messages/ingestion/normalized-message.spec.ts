import { MessageSource, MessageType } from '@prisma/client';
import { normalizeMessage } from './normalized-message';

describe('message normalization', () => {
  it.each([MessageSource.WHATSAPP, MessageSource.SMS, MessageSource.API])('preserves original English/Roman Urdu content for %s', (source) => {
    const text = '  Salam, mujhay invoice chahiye!  ';
    const result = normalizeMessage({ source, content: text, sender: '+92 (300) 123-4567' } as any);
    expect(result.content).toBe(text);
    expect(result.metadata.ingestion.normalizedText).toBe('Salam, mujhay invoice chahiye!');
    expect(result.sender).toBe(source === MessageSource.API ? '+92 (300) 123-4567' : '+923001234567');
  });
  it('preserves email subject/body and normalizes email sender', () => {
    const result = normalizeMessage({ source: MessageSource.EMAIL, type: MessageType.TEXT, sender: ' User@Example.COM ', subject: ' Invoice ', content: 'Body', externalId: ' ext-1 ' } as any);
    expect(result).toMatchObject({ sender: 'user@example.com', subject: 'Invoice', content: 'Body', externalId: 'ext-1' });
  });
  it('preserves optional timestamps, language, recipient, and safe metadata', () => {
    const result = normalizeMessage({ source: MessageSource.API, content: 'Hello', receivedAt: '2026-01-01T00:00:00.000Z', recipient: ' inbox ', originalLanguage: 'en', metadata: { providerId: 'p1', credentials: 'omit' } } as any);
    expect(result.receivedAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(result.metadata.ingestion).toMatchObject({ recipient: 'inbox', originalLanguage: 'en', sourceMetadata: { providerId: 'p1' } });
    expect((result.metadata.ingestion.sourceMetadata as object)).not.toHaveProperty('credentials');
  });
  it('defaults missing message type and optional fields without inventing data', () => {
    const result = normalizeMessage({ source: MessageSource.WEB_UPLOAD, content: 'uploaded note' } as any);
    expect(result.type).toBe(MessageType.TEXT);
    expect(result.sender).toBeNull();
    expect(result.subject).toBeNull();
    expect(result.externalId).toBeNull();
  });
});
