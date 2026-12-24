import { validateEnvironment } from './env.validation';

describe('validateEnvironment', () => {
  it('validates the bounded Ollama timeout', () => {
    expect(validateEnvironment({}).OLLAMA_TIMEOUT_MS).toBe('120000');
    expect(validateEnvironment({ OLLAMA_TIMEOUT_MS: '45000' }).OLLAMA_TIMEOUT_MS).toBe('45000');
    for (const value of ['0', 'NaN', '600001', '1.5']) {
      expect(() => validateEnvironment({ OLLAMA_TIMEOUT_MS: value })).toThrow('OLLAMA_TIMEOUT_MS');
    }
  });
  it('accepts safe development defaults', () => expect(validateEnvironment({ NODE_ENV: 'development' })).toMatchObject({ PORT: '4000', PROCESSING_CONCURRENCY: '1' }));
  it('rejects invalid URLs and numeric limits', () => {
    expect(() => validateEnvironment({ OLLAMA_BASE_URL: 'file:///etc' })).toThrow('OLLAMA_BASE_URL');
    expect(() => validateEnvironment({ PROCESSING_CONCURRENCY: 'NaN' })).toThrow('PROCESSING_CONCURRENCY');
    expect(() => validateEnvironment({ CLASSIFICATION_CONFIDENCE_THRESHOLD: '1.2' })).toThrow('CLASSIFICATION_CONFIDENCE_THRESHOLD');
  });
  it('requires production database, strong JWT and explicit HTTPS origins', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'production' })).toThrow('DATABASE_URL');
    const databaseUrl = 'postgresql://user:password@localhost/oneinbox';
    expect(() => validateEnvironment({ NODE_ENV: 'production', DATABASE_URL: databaseUrl, JWT_SECRET: 'replace-with-a-long-secret-value', API_CORS_ORIGINS: 'https://example.com' })).toThrow('JWT_SECRET');
    expect(() => validateEnvironment({ NODE_ENV: 'production', DATABASE_URL: databaseUrl, JWT_SECRET: 'a'.repeat(40), API_CORS_ORIGINS: 'http://example.com' })).toThrow('HTTPS');
  });
});
