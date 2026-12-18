import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

/** A production build with the role switcher left off, as it would be deployed. */
export const PLAIN_PORT = 3101;

const server = (port: number, env: Record<string, string>) => ({
  command: `npm run start -- --port ${port}`,
  port,
  env,
  reuseExistingServer: false,
});

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}` },
  webServer: [server(PORT, { DEMO_ROLES: '1' }), server(PLAIN_PORT, { DEMO_ROLES: '' })],
});
