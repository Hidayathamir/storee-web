import { defineConfig } from '@playwright/test';

const E2E_MODE = process.env.E2E_MODE === 'mock' ? 'mock' : 'live';
const API_URL =
  E2E_MODE === 'mock'
    ? 'http://localhost:8080'
    : (process.env.VITE_APP_API_URL ?? 'http://localhost:23001');
const PORT = Number(process.env.E2E_PORT ?? 5173);
const OUT = `node_modules/.cache/e2e-${E2E_MODE}`;

export default defineConfig({
  testDir: './e2e/live',
  fullyParallel: false,
  // The reason two files run at once is because some tests wait 30 seconds for a check of the server, and the others can use that time.
  workers: Number(process.env.E2E_WORKERS ?? 2),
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
  webServer: [
    {
      // The reason the tests open a built website is because the development server sends every source file again to each new browser, which is slow and not what a visitor gets.
      command: `npx vite build --base=/ --outDir ${OUT} --emptyOutDir && npx vite preview --outDir ${OUT} --port ${PORT} --strictPort --host localhost`,
      url: `http://localhost:${PORT}/`,
      timeout: 240_000,
      reuseExistingServer: true,
      env: {
        VITE_APP_API_URL: API_URL,
        VITE_APP_ENABLE_API_MOCKING: 'false',
      },
    },
    // The reason the mock server only starts in mock mode is because live mode must never intercept API calls, so the extra server is gated on E2E_MODE.
    ...(E2E_MODE === 'mock'
      ? [
          {
            command: 'npm run run-mock-server',
            url: 'http://localhost:8080/healthcheck',
            timeout: 30_000,
            reuseExistingServer: true,
            env: {
              VITE_APP_API_URL: 'http://localhost:8080',
              APP_MOCK_API_PORT: '8080',
            },
          },
        ]
      : []),
  ],
});
