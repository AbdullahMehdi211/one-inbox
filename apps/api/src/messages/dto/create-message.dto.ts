
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  IsDateString,
  IsObject,
  ValidateIf,
  Matches,
} from 'class-validator';

export enum MessageSource {
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  WEB_UPLOAD = 'WEB_UPLOAD',
  API = 'API',
}

export enum MessageType {
  TEXT = 'TEXT',
  VOICE = 'VOICE',
  IMAGE = 'IMAGE',
  DOCUMENT = 'DOCUMENT',
}

export class CreateMessageDto {
  @IsEnum(MessageSource)
  source: MessageSource;

  @IsOptional()
  @IsEnum(MessageType)
  type?: MessageType;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/\S/, { message: 'Sender must not be empty or whitespace only' })
  sender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ValidateIf((dto: CreateMessageDto) => !dto.type || dto.type === MessageType.TEXT)
  @IsString()
  @MaxLength(20000)
  @Matches(/\S/, { message: 'Text messages must not be empty or whitespace only' })
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/\S/, { message: 'Recipient must not be empty or whitespace only' })
  recipient?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  originalLanguage?: string;

  @IsOptional()
  @IsDateString()
  receivedAt?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(/\S/, { message: 'Media URL must not be empty or whitespace only' })
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/\S/, { message: 'External ID must not be empty or whitespace only' })
  externalId?: string;
}
