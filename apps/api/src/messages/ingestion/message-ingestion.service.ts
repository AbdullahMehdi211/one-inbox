import { Injectable, BadRequestException } from '@nestjs/common';
import { CreateMessageDto } from '../dto/create-message.dto';
import { normalizeMessage } from './normalized-message';

@Injectable()
export class MessageIngestionService {
  normalize(dto: CreateMessageDto) {
    try {
      return normalizeMessage(dto);
    } catch {
      throw new BadRequestException('Message metadata is invalid or too large');
    }
  }
}
