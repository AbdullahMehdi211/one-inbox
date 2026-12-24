import { LocalRateLimiter } from './local-rate-limiter';

describe('LocalRateLimiter', () => {
  it('limits each key for the configured window and resets afterward', () => {
    const limiter = new LocalRateLimiter(1000);
    expect(limiter.consume('auth:client', 2, 0)).toBe(true);
    expect(limiter.consume('auth:client', 2, 100)).toBe(true);
    expect(limiter.consume('auth:client', 2, 200)).toBe(false);
    expect(limiter.consume('upload:client', 2, 200)).toBe(true);
    expect(limiter.consume('auth:client', 2, 1000)).toBe(true);
  });
});
