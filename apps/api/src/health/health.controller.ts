import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  live() { return { status: 'ok' }; }

  @Get()
  health() { return this.live(); }

  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', dependencies: { database: 'ok', classification: 'optional' } };
    } catch {
      throw new ServiceUnavailableException({ status: 'not_ready', dependencies: { database: 'unavailable' } });
    }
  }
}
