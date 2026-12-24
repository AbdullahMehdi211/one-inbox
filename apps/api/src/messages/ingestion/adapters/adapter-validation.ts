import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateMessageDto } from '../../dto/create-message.dto';

export function objectPayload(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Invalid ingestion payload');
  return value as Record<string, unknown>;
}

export function allowOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) throw new BadRequestException('Invalid ingestion payload');
}

function validateJsonTree(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.length <= 500 && value.every((item) => validateJsonTree(item, depth + 1));
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return entries.length <= 200 && entries.every(([key, child]) => key.length <= 128 && key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && validateJsonTree(child, depth + 1));
  }
  return false;
}

export async function validateMessage(value: Record<string, unknown>, source: CreateMessageDto['source']): Promise<CreateMessageDto> {
  if (Object.values(value).some((entry) => entry === null)) throw new BadRequestException('Invalid ingestion payload');
  if (value.metadata !== undefined && (!value.metadata || typeof value.metadata !== 'object' || Array.isArray(value.metadata) || !validateJsonTree(value.metadata))) {
    throw new BadRequestException('Invalid ingestion payload');
  }
  if (value.metadata !== undefined && JSON.stringify(value.metadata).length > 16_384) throw new BadRequestException('Invalid ingestion payload');
  const dto = plainToInstance(CreateMessageDto, { ...value, source });
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length) throw new BadRequestException('Invalid ingestion payload');
  return dto;
}

export function timestamp(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value < 10_000_000_000 ? value * 1000 : value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Invalid ingestion timestamp');
    return date.toISOString();
  }
  if (typeof value === 'string' && value.length <= 64) return value;
  throw new BadRequestException('Invalid ingestion timestamp');
}
