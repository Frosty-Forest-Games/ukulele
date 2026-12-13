import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/song/departed');
  await page.reload();
});

test('easy chords swap hard chords and mark them', async ({ page }) => {
  await expect(page.locator('.sheet .chord', { hasText: 'Am/B' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Easier' }).click();
  await page.getByRole('button', { name: 'Easy chords' }).click();
  await expect(page.getByRole('button', { name: 'Easy chords' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.sheet .chord', { hasText: 'Am/B' })).toHaveCount(0);
  const swapped = page.locator('.sheet .chord.easy[title="Easy version of Am/B"]').first();
  await expect(swapped).toHaveText('Am');
  // Chord charts above the song show the easy chords too.
  await expect(page.locator('.chord-section')).not.toContainText('Am/B');
  // Remembered for next time.
  await page.reload();
  await expect(page.locator('.sheet .chord.easy').first()).toBeVisible();
});

test('easier key and capo suggestions can be used', async ({ page }) => {
  await page.getByRole('button', { name: 'Easier' }).click();
  const panel = page.getByRole('region', { name: 'Make it easier' });
  await expect(panel).toContainText('Right now:');
  const capo = panel.getByRole('button', { name: /^Use Capo on fret/ }).first();
  const key = panel.getByRole('button', { name: /^Use Key/ }).first();
  if (await capo.count()) {
    const fret = (await capo.getAttribute('aria-label'))!.match(/fret (\d+)/)![1];
    await capo.click();
    await expect(page.locator('.song-facts')).toContainText(`Capo ${fret} · shapes in`);
    await expect(page.locator('.song-facts')).toContainText('sounds in Am');
  } else {
    await key.click();
    await expect(page.locator('.song-facts')).toContainText('(from Am)');
  }
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to the original key' }).click();
  await expect(page.locator('.song-facts')).toContainText('Key Am');
  await expect(page.locator('.song-facts')).not.toContainText('Capo');
});
