import { defineConfig, devices } from '@playwright/test';

const port = process.env['E2E_PORT'] ?? '8766';

// `pnpm e2e` builds the app and runs it against a throwaway database, so it
// needs Go, psql and the Postgres server that .env points at.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${port}`,
    actionTimeout: 7_000,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e/server.mjs',
    url: `http://localhost:${port}/up`,
    // Set E2E_REUSE to keep one server running between test runs.
    reuseExistingServer: !!process.env['E2E_REUSE'],
    timeout: 180_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
  },
});
