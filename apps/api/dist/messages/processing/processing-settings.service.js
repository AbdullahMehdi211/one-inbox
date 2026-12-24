"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessingSettings = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
function integerSetting(config, key, fallback, min, max) {
    const raw = config.get(key);
    const value = raw === undefined || raw.trim() === '' ? fallback : Number(raw);
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw new Error(`Invalid ${key} configuration`);
    }
    return value;
}
let ProcessingSettings = class ProcessingSettings {
    enabled;
    pollIntervalMs;
    concurrency;
    maxAttempts;
    initialRetryDelayMs;
    maxRetryDelayMs;
    jobLeaseMs;
    constructor(config) {
        const enabled = config.get('PROCESSING_WORKER_ENABLED', 'true').toLowerCase();
        if (!['true', 'false'].includes(enabled))
            throw new Error('Invalid PROCESSING_WORKER_ENABLED configuration');
        this.enabled = enabled === 'true';
        this.pollIntervalMs = integerSetting(config, 'PROCESSING_POLL_INTERVAL_MS', 1000, 100, 300_000);
        this.concurrency = integerSetting(config, 'PROCESSING_CONCURRENCY', 1, 1, 32);
        this.maxAttempts = integerSetting(config, 'PROCESSING_MAX_ATTEMPTS', 5, 1, 20);
        this.initialRetryDelayMs = integerSetting(config, 'PROCESSING_INITIAL_RETRY_DELAY_MS', 5000, 100, 3_600_000);
        this.maxRetryDelayMs = integerSetting(config, 'PROCESSING_MAX_RETRY_DELAY_MS', 300_000, this.initialRetryDelayMs, 86_400_000);
        this.jobLeaseMs = integerSetting(config, 'PROCESSING_JOB_LEASE_MS', 60_000, 30_000, 3_600_000);
    }
};
exports.ProcessingSettings = ProcessingSettings;
exports.ProcessingSettings = ProcessingSettings = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], ProcessingSettings);
//# sourceMappingURL=processing-settings.service.js.map