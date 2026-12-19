import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './mobile/e2e',
  outputDir: '.mobile-test/results',
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 },
    launchOptions: process.platform === 'win32' ? { channel: 'chrome' } : {} },
  webServer: { command: 'npm run preview', url: 'http://127.0.0.1:4173', reuseExistingServer: true }
});
