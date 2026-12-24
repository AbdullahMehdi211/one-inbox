"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateEnvironment = validateEnvironment;
const defaults = {
    PORT: '4000',
    JWT_EXPIRES_IN: '15m',
    API_CORS_ORIGINS: 'http://localhost:3000',
    OLLAMA_BASE_URL: 'http://localhost:11434',
    OLLAMA_MODEL: 'qwen2.5:7b',
    OLLAMA_TIMEOUT_MS: '120000',
    CLASSIFICATION_CONFIDENCE_THRESHOLD: '0.75',
    LOCAL_STORAGE_PATH: 'var/one-inbox-uploads',
    MAX_ATTACHMENT_SIZE_BYTES: '10485760',
    API_REQUEST_BODY_LIMIT_BYTES: '262144',
    PROCESSING_WORKER_ENABLED: 'true',
    PROCESSING_POLL_INTERVAL_MS: '1000',
    PROCESSING_CONCURRENCY: '1',
    PROCESSING_MAX_ATTEMPTS: '5',
    PROCESSING_INITIAL_RETRY_DELAY_MS: '5000',
    PROCESSING_MAX_RETRY_DELAY_MS: '300000',
    PROCESSING_JOB_LEASE_MS: '60000',
    API_RATE_LIMIT_WINDOW_MS: '60000',
    AUTH_RATE_LIMIT_MAX: '10',
    REGISTER_RATE_LIMIT_MAX: '5',
    INGEST_RATE_LIMIT_MAX: '30',
    UPLOAD_RATE_LIMIT_MAX: '30',
    PROCESSING_RETRY_RATE_LIMIT_MAX: '30',
};
const integerBounds = {
    OLLAMA_TIMEOUT_MS: [1000, 600000],
    PORT: [1, 65535], MAX_ATTACHMENT_SIZE_BYTES: [1, 104857600], API_REQUEST_BODY_LIMIT_BYTES: [1024, 10485760], PROCESSING_POLL_INTERVAL_MS: [100, 300000],
    PROCESSING_CONCURRENCY: [1, 32], PROCESSING_MAX_ATTEMPTS: [1, 20], PROCESSING_INITIAL_RETRY_DELAY_MS: [100, 3600000],
    PROCESSING_MAX_RETRY_DELAY_MS: [100, 86400000], PROCESSING_JOB_LEASE_MS: [30000, 3600000],
    API_RATE_LIMIT_WINDOW_MS: [1000, 3600000], AUTH_RATE_LIMIT_MAX: [1, 1000], REGISTER_RATE_LIMIT_MAX: [1, 1000],
    INGEST_RATE_LIMIT_MAX: [1, 10000], UPLOAD_RATE_LIMIT_MAX: [1, 1000], PROCESSING_RETRY_RATE_LIMIT_MAX: [1, 1000],
};
function validateEnvironment(input) {
    const env = { ...defaults, ...input };
    const production = env.NODE_ENV === 'production';
    if (production) {
        try {
            const databaseUrl = new URL(env.DATABASE_URL);
            if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol) || !databaseUrl.hostname || !databaseUrl.pathname.slice(1))
                throw new Error();
        }
        catch {
            throw new Error('DATABASE_URL must be a valid PostgreSQL URL in production');
        }
        if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || /replace|change.?me|example|secret/i.test(env.JWT_SECRET))
            throw new Error('JWT_SECRET must be a non-placeholder value of at least 32 characters in production');
        if (!env.API_CORS_ORIGINS || env.API_CORS_ORIGINS.includes('*'))
            throw new Error('API_CORS_ORIGINS must contain explicit production origins');
    }
    for (const [key, [min, max]] of Object.entries(integerBounds)) {
        const value = Number(env[key]);
        if (!Number.isSafeInteger(value) || value < min || value > max)
            throw new Error(`Invalid ${key} configuration`);
    }
    const confidence = Number(env.CLASSIFICATION_CONFIDENCE_THRESHOLD);
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)
        throw new Error('Invalid CLASSIFICATION_CONFIDENCE_THRESHOLD configuration');
    if (!['true', 'false'].includes(env.PROCESSING_WORKER_ENABLED.toLowerCase()))
        throw new Error('Invalid PROCESSING_WORKER_ENABLED configuration');
    if (!/^\d+(?:s|m|h|d)$/.test(env.JWT_EXPIRES_IN))
        throw new Error('Invalid JWT_EXPIRES_IN configuration');
    for (const key of ['OLLAMA_BASE_URL']) {
        try {
            const url = new URL(env[key]);
            if (!['http:', 'https:'].includes(url.protocol))
                throw new Error();
        }
        catch {
            throw new Error(`Invalid ${key} configuration`);
        }
    }
    if (!env.OLLAMA_MODEL.trim() || !env.LOCAL_STORAGE_PATH.trim())
        throw new Error('Invalid application configuration');
    const origins = env.API_CORS_ORIGINS.split(',').map((origin) => origin.trim());
    if (!origins.length || origins.some((origin) => { try {
        const url = new URL(origin);
        return !['http:', 'https:'].includes(url.protocol) || url.origin !== origin;
    }
    catch {
        return true;
    } }))
        throw new Error('Invalid API_CORS_ORIGINS configuration');
    if (production && origins.some((origin) => !origin.startsWith('https://')))
        throw new Error('Production CORS origins must use HTTPS');
    if (Number(env.PROCESSING_MAX_RETRY_DELAY_MS) < Number(env.PROCESSING_INITIAL_RETRY_DELAY_MS))
        throw new Error('PROCESSING_MAX_RETRY_DELAY_MS must be at least PROCESSING_INITIAL_RETRY_DELAY_MS');
    return env;
}
//# sourceMappingURL=env.validation.js.map