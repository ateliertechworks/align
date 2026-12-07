import { defineConfig } from '@playwright/test';

const PORT = 3100;
const sizes = { desktop: [1440, 900], tablet: [820, 1180], mobile: [390, 844] } as const;

/** Runs against the production build (npm run build first) with the in-memory store and no AI key. */
export default defineConfig({
  testDir: 'tests/e2e', workers: 1, timeout: 120_000, expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${PORT}`, channel: process.env.PW_CHANNEL ?? 'chrome', trace: 'retain-on-failure', permissions: ['clipboard-read', 'clipboard-write'] },
  projects: Object.entries(sizes).map(([name, [width, height]]) => ({ name, use: { viewport: { width, height }, hasTouch: name !== 'desktop', isMobile: name !== 'desktop' } })),
  webServer: {
    command: `npx next start -p ${PORT}`, url: `http://localhost:${PORT}/api/health`, reuseExistingServer: false,
    env: { AUTH_SECRET: 'e2e-secret', DEMO_MODE: 'true', APP_URL: '', KV_REST_API_URL: '', UPSTASH_REDIS_REST_URL: '', GEMINI_API_KEY: '', GROQ_API_KEY: '' },
  },
});
