import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['tests/{unit,integration,accuracy}/**/*.test.ts'], testTimeout: 20_000, env: { AUTH_SECRET: 'test-secret', DEMO_MODE: 'true' } },
});
