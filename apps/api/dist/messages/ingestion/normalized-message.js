"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeMessage = normalizeMessage;
const client_1 = require("@prisma/client");
const blockedKey = /password|secret|token|authorization|credential/i;
function isSafeJson(value, depth = 0) {
    if (depth > 8)
        return false;
    if (value === null || typeof value === 'string' || typeof value === 'boolean')
        return true;
    if (typeof value === 'number')
        return Number.isFinite(value);
    if (Array.isArray(value))
        return value.length <= 500 && value.every((item) => isSafeJson(item, depth + 1));
    if (typeof value === 'object') {
        const entries = Object.entries(value);
        return entries.length <= 200 && entries.every(([key, child]) => key.length <= 128 && key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && isSafeJson(child, depth + 1));
    }
    return false;
}
function safeMetadata(value) {
    if (!value)
        return {};
    if (!isSafeJson(value))
        throw new Error('metadata invalid');
    const json = JSON.stringify(value);
    if (json.length > 16_384)
        throw new Error('metadata too large');
    const clean = (item) => {
        if (Array.isArray(item))
            return item.map(clean);
        if (item && typeof item === 'object')
            return Object.fromEntries(Object.entries(item).filter(([key]) => !blockedKey.test(key)).map(([key, child]) => [key, clean(child)]));
        return item;
    };
    return clean(value);
}
function normalizeSender(source, sender) {
    if (!sender)
        return null;
    const trimmed = sender.trim();
    if (source === client_1.MessageSource.EMAIL)
        return trimmed.toLowerCase();
    if (source === client_1.MessageSource.WHATSAPP || source === client_1.MessageSource.SMS)
        return trimmed.replace(/[\s().-]/g, '');
    return trimmed;
}
function normalizeMessage(dto) {
    const source = dto.source;
    const type = (dto.type ?? client_1.MessageType.TEXT);
    const content = dto.content ?? null;
    return {
        source, type, sender: normalizeSender(source, dto.sender), subject: dto.subject?.trim() || null,
        content, externalId: dto.externalId?.trim() || null,
        receivedAt: dto.receivedAt ? new Date(dto.receivedAt) : new Date(),
        metadata: {
            ingestion: {
                recipient: dto.recipient?.trim() || null,
                originalLanguage: dto.originalLanguage?.trim() || null,
                normalizedText: content === null ? null : content.replace(/\r\n?/g, '\n').trim(),
                sourceMetadata: safeMetadata(dto.metadata),
            },
        },
    };
}
//# sourceMappingURL=normalized-message.js.map