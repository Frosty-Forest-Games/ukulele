import { defineConfig, devices } from '@playwright/test';

// PORT lets two halves of the tests run side by side.
const port = process.env.PORT ?? '4791';

export default defineConfig({
  testDir: 'tests',
  // Share single tests (not whole files) between the workers: same load, finishes sooner.
  fullyParallel: true,
  use: { baseURL: process.env.BASE_URL ?? `http://localhost:${port}/ukulele/` },
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}/ukulele/`,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'computer', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
});
