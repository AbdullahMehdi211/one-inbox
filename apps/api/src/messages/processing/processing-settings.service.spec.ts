import { ProcessingSettings } from './processing-settings.service';

describe('ProcessingSettings', () => {
  const configFor = (values: Record<string, string>) => ({ get: (key: string, fallback?: string) => values[key] ?? fallback }) as any;

  it('uses conservative defaults and validates settings', () => {
    expect(new ProcessingSettings(configFor({}))).toMatchObject({ enabled: true, pollIntervalMs: 1000, concurrency: 1, maxAttempts: 5, initialRetryDelayMs: 5000, maxRetryDelayMs: 300000, jobLeaseMs: 60000 });
    expect(() => new ProcessingSettings(configFor({ PROCESSING_CONCURRENCY: '0' }))).toThrow('Invalid PROCESSING_CONCURRENCY configuration');
    expect(() => new ProcessingSettings(configFor({ PROCESSING_WORKER_ENABLED: 'sometimes' }))).toThrow('Invalid PROCESSING_WORKER_ENABLED configuration');
    expect(() => new ProcessingSettings(configFor({ PROCESSING_INITIAL_RETRY_DELAY_MS: '2000', PROCESSING_MAX_RETRY_DELAY_MS: '1000' }))).toThrow('Invalid PROCESSING_MAX_RETRY_DELAY_MS configuration');
  });
});
