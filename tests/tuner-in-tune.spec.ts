import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

// The microphone hears an A string that is exactly in tune.
const wav = fileURLToPath(new URL('./fixtures/tuner-a-in-tune.wav', import.meta.url));
test.use({
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('a string held in tune gets a tick, and the tuner moves on to the next string', async ({ page }) => {
  await page.goto('./#/practice');
  await expect(page.locator('.tuner-head img')).toBeVisible();
  await page.getByRole('radio', { name: 'Tune the A4 string' }).click();
  await page.getByRole('button', { name: 'Start tuner' }).click();
  await expect(page.getByTestId('tuner-advice')).toHaveText('In tune ✓', { timeout: 10000 });
  const a = page.getByRole('radio', { name: 'Tune the A4 string' });
  await expect(a.getByLabel('in tune')).toBeVisible({ timeout: 5000 });
  // Picked by hand: the next string not yet in tune is picked next (after A comes G).
  await expect(page.getByRole('radio', { name: 'Tune the G4 string' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('tuner-advice')).toContainText('to G4');
  await page.getByRole('button', { name: 'Tune again' }).click();
  await expect(a.getByLabel('in tune')).toHaveCount(0);
});
