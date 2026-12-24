import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService, { provide: (await import('../prisma/prisma.service')).PrismaService, useValue: {} }, { provide: (await import('@nestjs/jwt')).JwtService, useValue: {} }, { provide: (await import('@nestjs/config')).ConfigService, useValue: {} }],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
