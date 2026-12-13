import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed++;
    };
  });
});

test('print a song in its chosen key, with chord charts', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() =>
    localStorage.setItem(
      'ukulele-data',
      JSON.stringify({ version: 1, songs: { departed: { transpose: 2, easy: true } }, settings: {}, userSongs: {} }),
    ),
  );
  await page.reload();
  await page.goto('./#/song/departed');
  await page.getByRole('link', { name: 'Print' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  await expect(page.locator('.print-sub')).toContainText('Key Bm');
  await expect(page.locator('.print-chords li').first()).toBeVisible();
  await expect(page.locator('.print-page .chord.easy').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('nav.nav')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeHidden();
});

test('print a whole setlist, one song per page', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() =>
    localStorage.setItem(
      'ukulele-data',
      JSON.stringify({
        version: 1,
        songs: {},
        settings: {},
        userSongs: {},
        setlists: { s1: { name: 'Friday jam', songs: ['departed', 'the-man-with-the-skeleton-arms'], created: 1 } },
      }),
    ),
  );
  await page.reload();
  await page.goto('./#/setlist/s1');
  await page.getByRole('link', { name: 'Print' }).click();
  await expect(page.locator('.print-cover li')).toHaveCount(2);
  await expect(page.locator('.print-song')).toHaveCount(2);
  await page.emulateMedia({ media: 'print' });
  const breaks = await page.locator('.print-song').evaluateAll((els) => els.map((e) => getComputedStyle(e).breakBefore));
  expect(breaks[1]).toBe('page');
});
