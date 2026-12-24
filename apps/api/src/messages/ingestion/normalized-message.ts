import { MessageSource, MessageType, Prisma } from '@prisma/client';
import { CreateMessageDto } from '../dto/create-message.dto';

export interface NormalizedMessage {
  source: MessageSource;
  type: MessageType;
  sender: string | null;
  subject: string | null;
  content: string | null;
  externalId: string | null;
  receivedAt: Date;
  metadata: Prisma.InputJsonObject;
}

const blockedKey = /password|secret|token|authorization|credential/i;
function isSafeJson(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.length <= 500 && value.every((item) => isSafeJson(item, depth + 1));
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return entries.length <= 200 && entries.every(([key, child]) => key.length <= 128 && key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && isSafeJson(child, depth + 1));
  }
  return false;
}
function safeMetadata(value: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!value) return {};
  if (!isSafeJson(value)) throw new Error('metadata invalid');
  const json = JSON.stringify(value);
  if (json.length > 16_384) throw new Error('metadata too large');
  const clean = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(clean);
    if (item && typeof item === 'object') return Object.fromEntries(Object.entries(item).filter(([key]) => !blockedKey.test(key)).map(([key, child]) => [key, clean(child)]));
    return item;
  };
  return clean(value) as Record<string, unknown>;
}

function normalizeSender(source: MessageSource, sender?: string): string | null {
  if (!sender) return null;
  const trimmed = sender.trim();
  if (source === MessageSource.EMAIL) return trimmed.toLowerCase();
  if (source === MessageSource.WHATSAPP || source === MessageSource.SMS) return trimmed.replace(/[\s().-]/g, '');
  return trimmed;
}

export function normalizeMessage(dto: CreateMessageDto): NormalizedMessage {
  const source = dto.source as MessageSource;
  const type = (dto.type ?? MessageType.TEXT) as MessageType;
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
    } as Prisma.InputJsonObject,
  };
}
