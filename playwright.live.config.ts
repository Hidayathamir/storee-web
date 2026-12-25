import { defineConfig } from '@playwright/test';

const API_URL = process.env.VITE_APP_API_URL ?? 'http://localhost:23001';
const PORT = Number(process.env.E2E_PORT ?? 5173);

export default defineConfig({
  testDir: './e2e/live',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    // The reason the base URL uses localhost is because the API URL also uses localhost, so the HttpOnly cookie is same-site and the browser sends it on XHR (127.0.0.1 vs localhost would be cross-site and SameSite=Lax would drop it).
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    launchOptions: process.env.PW_CHROME_PATH
      ? { executablePath: process.env.PW_CHROME_PATH, args: ['--no-sandbox'] }
      : { args: ['--no-sandbox'] },
  },
  projects: [{ name: 'live-chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npx vite --port ${PORT} --host localhost`,
    url: `http://localhost:${PORT}/`,
    timeout: 60_000,
    reuseExistingServer: true,
    env: {
      VITE_APP_API_URL: API_URL,
      VITE_APP_ENABLE_API_MOCKING: 'false',
    },
  },
});
