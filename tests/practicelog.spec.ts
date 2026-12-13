import { expect, test } from '@playwright/test';

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test('the practice timer on a song page adds time to the log', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await page.clock.fastForward('02:05');
  await expect(page.getByTestId('practice-elapsed')).toHaveText('2:05');
  await page.getByRole('button', { name: 'Stop practice timer' }).click();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('ukulele-data')!).log);
  const total = Object.entries(log as Record<string, number>)
    .filter(([k]) => k.includes('|departed|'))
    .reduce((s, [, v]) => s + v, 0);
  expect(Math.round(total)).toBe(125);
  await expect(page.getByText('Practiced 2 min in all')).toBeVisible();
});

test('the Log tab shows the streak, this week and the most practised songs', async ({ page }) => {
  const today = new Date();
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
  const log = {
    [`${dateKey(today)}|departed|dev1`]: 600,
    [`${dateKey(yesterday)}|departed|dev1`]: 300,
    [`${dateKey(yesterday)}|the-man-with-the-skeleton-arms|dev2`]: 1200,
  };
  await page.goto('./');
  await page.evaluate((log) => {
    localStorage.clear();
    localStorage.setItem(
      'ukulele-data',
      JSON.stringify({ version: 1, songs: {}, settings: {}, userSongs: {}, setlists: {}, log, trainer: {} }),
    );
  }, log);
  await page.goto('./#/practice?tab=log');
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Log' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('streak')).toHaveText('2');
  await expect(page.locator('.heat.today')).toHaveClass(/heat-2/);
  const top = page.locator('.top-songs li');
  await expect(top).toHaveCount(today.getDate() === 1 ? 1 : 2);
  if (today.getDate() !== 1) await expect(top.first()).toContainText('Skeleton Arms');
  // Fits the phone screen: no sideways scrolling of the page.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
