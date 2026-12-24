"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.objectPayload = objectPayload;
exports.allowOnlyKeys = allowOnlyKeys;
exports.validateMessage = validateMessage;
exports.timestamp = timestamp;
const common_1 = require("@nestjs/common");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const create_message_dto_1 = require("../../dto/create-message.dto");
function objectPayload(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new common_1.BadRequestException('Invalid ingestion payload');
    return value;
}
function allowOnlyKeys(value, allowed) {
    if (Object.keys(value).some((key) => !allowed.includes(key)))
        throw new common_1.BadRequestException('Invalid ingestion payload');
}
function validateJsonTree(value, depth = 0) {
    if (depth > 8)
        return false;
    if (value === null || typeof value === 'string' || typeof value === 'boolean')
        return true;
    if (typeof value === 'number')
        return Number.isFinite(value);
    if (Array.isArray(value))
        return value.length <= 500 && value.every((item) => validateJsonTree(item, depth + 1));
    if (typeof value === 'object') {
        const entries = Object.entries(value);
        return entries.length <= 200 && entries.every(([key, child]) => key.length <= 128 && key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && validateJsonTree(child, depth + 1));
    }
    return false;
}
async function validateMessage(value, source) {
    if (Object.values(value).some((entry) => entry === null))
        throw new common_1.BadRequestException('Invalid ingestion payload');
    if (value.metadata !== undefined && (!value.metadata || typeof value.metadata !== 'object' || Array.isArray(value.metadata) || !validateJsonTree(value.metadata))) {
        throw new common_1.BadRequestException('Invalid ingestion payload');
    }
    if (value.metadata !== undefined && JSON.stringify(value.metadata).length > 16_384)
        throw new common_1.BadRequestException('Invalid ingestion payload');
    const dto = (0, class_transformer_1.plainToInstance)(create_message_dto_1.CreateMessageDto, { ...value, source });
    const errors = await (0, class_validator_1.validate)(dto, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length)
        throw new common_1.BadRequestException('Invalid ingestion payload');
    return dto;
}
function timestamp(value) {
    if (value === undefined || value === null)
        return undefined;
    if (typeof value === 'number' && Number.isFinite(value)) {
        const date = new Date(value < 10_000_000_000 ? value * 1000 : value);
        if (Number.isNaN(date.getTime()))
            throw new common_1.BadRequestException('Invalid ingestion timestamp');
        return date.toISOString();
    }
    if (typeof value === 'string' && value.length <= 64)
        return value;
    throw new common_1.BadRequestException('Invalid ingestion timestamp');
}
//# sourceMappingURL=adapter-validation.js.map