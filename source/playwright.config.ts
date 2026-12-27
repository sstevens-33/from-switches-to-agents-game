import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  reporter: 'list',
  timeout: 60_000,
  // Every test starts from its own browser and its own save, so they can run side by side.
  fullyParallel: true,
  workers: '70%',
  // Uses the installed Google Chrome, so no separate browser download.
  use: { channel: 'chrome', viewport: { width: 1280, height: 800 } },
});
