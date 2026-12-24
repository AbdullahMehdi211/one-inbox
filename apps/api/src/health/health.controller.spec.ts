import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const prisma = { $queryRaw: jest.fn() };
  const controller = new HealthController(prisma as never);
  beforeEach(() => jest.clearAllMocks());

  it('reports liveness without checking dependencies', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('reports database readiness without requiring Ollama', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
    await expect(controller.ready()).resolves.toEqual({ status: 'ok', dependencies: { database: 'ok', classification: 'optional' } });
  });

  it('returns a safe unavailable result when database is down', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('private connection detail'));
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
