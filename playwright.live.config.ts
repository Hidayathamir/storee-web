import { defineConfig } from '@playwright/test';

/**
 * Live-backend e2e config. Separate from the default (mock-server) config so
 * `npm run test:e2e:live` never mixes MSW demo state with the real API.
 *
 * Prerequisites:
 * - Backend running: `make run-all` in ../storee (API http://localhost:23001)
 * - Frontend dev server started by webServer below, or reuse port 5173.
 * - System Chrome: set PW_CHROME_PATH, defaults to /usr/bin/google-chrome.
 */
const API_URL = process.env.VITE_APP_API_URL ?? 'http://localhost:23001';
const PORT = Number(process.env.E2E_PORT ?? 5173);

export default defineConfig({
  testDir: './e2e/live',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    launchOptions: process.env.PW_CHROME_PATH
      ? { executablePath: process.env.PW_CHROME_PATH, args: ['--no-sandbox'] }
      : { args: ['--no-sandbox'] },
  },
  projects: [{ name: 'live-chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npx vite --port ${PORT} --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/`,
    timeout: 60_000,
    reuseExistingServer: true,
    env: {
      VITE_APP_API_URL: API_URL,
      VITE_APP_ENABLE_API_MOCKING: 'false',
    },
  },
});
