// Checkpoint R4 Playwright E2E configuration scaffold (run after installing @playwright/test in R4).
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

export default {
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(env.CI),
  retries: env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: env.E2E_BASE_URL || 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
};
