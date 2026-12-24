import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

function integerSetting(config: ConfigService, key: string, fallback: number, min: number, max: number): number {
  const raw = config.get<string>(key);
  const value = raw === undefined || raw.trim() === '' ? fallback : Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${key} configuration`);
  }
  return value;
}

@Injectable()
export class ProcessingSettings {
  readonly enabled: boolean;
  readonly pollIntervalMs: number;
  readonly concurrency: number;
  readonly maxAttempts: number;
  readonly initialRetryDelayMs: number;
  readonly maxRetryDelayMs: number;
  readonly jobLeaseMs: number;

  constructor(config: ConfigService) {
    const enabled = config.get<string>('PROCESSING_WORKER_ENABLED', 'true').toLowerCase();
    if (!['true', 'false'].includes(enabled)) throw new Error('Invalid PROCESSING_WORKER_ENABLED configuration');
    this.enabled = enabled === 'true';
    this.pollIntervalMs = integerSetting(config, 'PROCESSING_POLL_INTERVAL_MS', 1000, 100, 300_000);
    this.concurrency = integerSetting(config, 'PROCESSING_CONCURRENCY', 1, 1, 32);
    this.maxAttempts = integerSetting(config, 'PROCESSING_MAX_ATTEMPTS', 5, 1, 20);
    this.initialRetryDelayMs = integerSetting(config, 'PROCESSING_INITIAL_RETRY_DELAY_MS', 5000, 100, 3_600_000);
    this.maxRetryDelayMs = integerSetting(config, 'PROCESSING_MAX_RETRY_DELAY_MS', 300_000, this.initialRetryDelayMs, 86_400_000);
    this.jobLeaseMs = integerSetting(config, 'PROCESSING_JOB_LEASE_MS', 60_000, 30_000, 3_600_000);
  }
}
