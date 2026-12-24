import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const apiBaseUrl = process.env.API_BASE_URL ?? 'http://localhost:4000';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e-spec.ts',
  fullyParallel: false,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    launchOptions: { channel: 'chrome' },
  },
  webServer: [
    {
      command: 'npm run start:dev',
      cwd: path.resolve(__dirname, '../api'),
      url: `${apiBaseUrl}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { PROCESSING_WORKER_ENABLED: 'true', PROCESSING_CONCURRENCY: '1', AUTH_RATE_LIMIT_MAX: '25' },
    },
    {
      command: 'npm run dev',
      cwd: __dirname,
      url: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
