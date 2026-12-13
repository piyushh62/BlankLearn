import { defineConfig } from '@playwright/test';

// Ports default to the dev ones. E2E_WEB_PORT, E2E_API_PORT and E2E_MOCK_PORT
// move a run aside so two checkouts can run the suite at the same time.
const web = process.env.E2E_WEB_PORT || '5173';
const api = process.env.E2E_API_PORT || '4242';
const mock = process.env.E2E_MOCK_PORT || '4319';
process.env.MOCK_AI_BASE_URL ??= `http://127.0.0.1:${mock}/v1`;

export default defineConfig({
  testDir: 'tests/e2e/browser',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${web}`,
    trace: 'retain-on-failure',
    // Silent suite: no audible output, and the microphone is a fake device so recording tests need no permission or hardware.
    launchOptions: { args: ['--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
  },
  webServer: [
    {
      command: 'npm run dev:server',
      url: `http://127.0.0.1:${api}/api/health`,
      // A host-level PORT (for example from an IDE) must not move the API
      // away from the Vite proxy this test expects.
      env: { PORT: api },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    },
    {
      command: `npm run dev:client -- --port ${web} --strictPort`,
      url: `http://localhost:${web}`,
      // BLANKLEARN_SILENT stubs speechSynthesis in the page (vite.config.ts); --mute-audio covers the rest.
      env: { PORT: api, BLANKLEARN_SILENT: '1' },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    },
    {
      command: `npx tsx tests/e2e/mock-ai-server.ts --port ${mock}`,
      url: `http://127.0.0.1:${mock}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000
    }
  ]
});
