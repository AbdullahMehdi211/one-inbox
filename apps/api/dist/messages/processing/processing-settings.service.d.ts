import { ConfigService } from '@nestjs/config';
export declare class ProcessingSettings {
    readonly enabled: boolean;
    readonly pollIntervalMs: number;
    readonly concurrency: number;
    readonly maxAttempts: number;
    readonly initialRetryDelayMs: number;
    readonly maxRetryDelayMs: number;
    readonly jobLeaseMs: number;
    constructor(config: ConfigService);
}
