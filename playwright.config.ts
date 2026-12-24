import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  // Share single tests (not whole files) between the workers: same load, finishes sooner.
  fullyParallel: true,
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:4791/ukulele/' },
  // With BASE_URL set (the live site, or a copy that is already running) nothing has to be started,
  // so parts of the tests can run side by side (--shard=1/3 …).
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 4791 --strictPort',
        url: 'http://localhost:4791/ukulele/',
        reuseExistingServer: false,
      },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'computer', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
});
