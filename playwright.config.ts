import { defineConfig, devices } from '@playwright/test';

/**
 * One config, three ways to run:
 *  - local:      no BASE_URL -> Playwright builds and starts the app itself
 *  - CI on PR:   BASE_URL = the PR's tagged Cloud Run revision URL (Day 2)
 *  - staging:    BASE_URL = staging URL, usually with --grep @smoke
 */
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080';
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI, // a stray test.only fails the build instead of silently skipping the suite
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: isCI
    ? [['blob'], ['github'], ['junit', { outputFile: 'test-results/junit.xml' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    timezoneId: 'America/Montreal', // the restaurant's zone, so datetime inputs mean the same thing everywhere
  },
  projects: [
    {
      name: 'api',
      testDir: './tests/api',
    },
    {
      name: 'e2e-chromium',
      testDir: './tests/e2e',
      use: { ...devices['Desktop Chrome'], locale: 'en-CA' },
    },
    {
      // Restaurant staff use phones: smoke-test the Safari engine on a mobile viewport.
      name: 'e2e-mobile-webkit',
      testDir: './tests/e2e',
      grep: /@smoke/,
      use: { ...devices['iPhone 13'], locale: 'en-CA' },
    },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: isCI ? 'npm start' : 'npm run build && npm start',
        url: `${BASE_URL}/health`,
        reuseExistingServer: !isCI,
        timeout: 120_000,
        env: { APP_ENV: isCI ? 'ci' : 'local' },
      },
});
