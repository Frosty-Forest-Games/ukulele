import { expect, test, type Page } from '@playwright/test';

const seed = async (page: Page, songs: Record<string, unknown>, settings: Record<string, unknown> = {}) => {
  await page.goto('./');
  await page.evaluate(
    ([songs, settings]) => {
      localStorage.clear();
      localStorage.setItem('ukulele-data', JSON.stringify({ version: 1, songs, settings, userSongs: {} }));
    },
    [songs, settings] as const,
  );
  await page.reload();
};

const longAgo = Date.now() - 10 * 24 * 3600 * 1000;

test('refresh reviews: still got it, or rusty', async ({ page }) => {
  await seed(page, {
    departed: { status: 'learned', reviewDue: longAgo, reviewStep: 0 },
    'the-man-with-the-skeleton-arms': { status: 'learned', reviewDue: longAgo, reviewStep: 2 },
  });
  await expect(page.getByRole('heading', { name: 'Time for a refresh' })).toBeVisible();
  const departed = page.locator('.review-item', { hasText: 'Departed' });
  await departed.getByRole('button', { name: 'Still got it' }).click();
  await expect(departed).toContainText('Back for a check in 3 weeks');

  const skeleton = page.locator('.review-item', { hasText: 'Skeleton Arms' });
  await skeleton.getByRole('button', { name: 'Rusty' }).click();
  await expect(skeleton).toContainText('Moved back to Learning');
  await expect(page.locator('.song-list').first()).toContainText('Skeleton Arms'); // now on the Learning shelf

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Time for a refresh' })).toHaveCount(0);
});

test('a due review also shows on the song page', async ({ page }) => {
  await seed(page, { departed: { status: 'learned', reviewDue: longAgo } });
  await page.goto('./#/song/departed');
  await expect(page.getByText('Time for a refresh: can you still play this one?')).toBeVisible();
  await page.getByRole('button', { name: 'Still got it' }).click();
  await expect(page.getByRole('status')).toContainText('Back for a check');
});

test('marking a song Learned schedules its first review in a week', async ({ page }) => {
  await seed(page, {});
  await page.goto('./#/song/departed');
  await page.getByRole('combobox', { name: 'Status' }).selectOption('learned');
  const due = await page.evaluate(() => JSON.parse(localStorage.getItem('ukulele-data')!).songs.departed.reviewDue);
  expect(Math.round((due - Date.now()) / (24 * 3600 * 1000))).toBe(7);
});

test('play something picks from the chosen statuses', async ({ page }) => {
  await seed(page, { departed: { status: 'archived' } });
  const group = page.getByRole('group', { name: 'Pick from' });
  await expect(group.getByRole('button', { name: 'Archived' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Pick a song for me' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Man With The Skeleton Arms' })).toBeVisible();

  // Only archived songs: picks the archived one.
  await page.goto('./');
  for (const s of ['Unlearned', 'Learning', 'Learned']) await group.getByRole('button', { name: s, exact: true }).click();
  await group.getByRole('button', { name: 'Archived' }).click();
  await page.getByRole('button', { name: 'Pick a song for me' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();

  // Nothing chosen: says so.
  await page.goto('./');
  await group.getByRole('button', { name: 'Archived' }).click();
  await page.getByRole('button', { name: 'Pick a song for me' }).click();
  await expect(page.getByRole('status')).toContainText('Choose more above');
});

test('song of the day links to a song', async ({ page }) => {
  await seed(page, {});
  const card = page.locator('.song-of-day');
  const title = await card.locator('.big-link').textContent();
  await card.locator('.big-link').click();
  await expect(page.getByRole('heading', { level: 1, name: title! })).toBeVisible();
});

test('Home fits the screen', async ({ page }) => {
  await seed(page, {});
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  const box = await page.locator('.play-something').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('tabs show only in the "Chords + tabs" view', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.goto('./');
  await page.evaluate((t) => {
    localStorage.clear();
    localStorage.setItem('ukulele-data', JSON.stringify({ version: 1, songs: {}, settings: {}, userSongs: { 'cielito-lindo': t } }));
  }, readFileSync('tests/fixtures/songs/cielito-lindo.cho', 'utf8'));
  await page.reload();
  await page.goto('./#/song/cielito-lindo');
  await expect(page.locator('pre.tab')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'View' }).selectOption('tabs');
  await expect(page.locator('pre.tab').first()).toContainText('A|-----0---3---|');
  await expect(page.locator('.sheet .chord').first()).toBeVisible(); // chords too

  await page.goto('./#/song/departed');
  const options = await page.getByRole('combobox', { name: 'View' }).locator('option').allTextContents();
  expect(options).not.toContain('Chords + tabs');
});

test('two columns on wide screens', async ({ page }, info) => {
  await seed(page, {});
  await page.goto('./#/song/departed');
  const button = page.getByRole('button', { name: 'Two columns' });
  if (info.project.name === 'phone') {
    await expect(button).toBeHidden();
    return;
  }
  await page.setViewportSize({ width: 1400, height: 900 });
  await button.click();
  await expect(page.locator('.sheet')).toHaveCSS('column-count', '2');
  const sections = page.locator('.sheet-section');
  const xs = await sections.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(xs).size).toBeGreaterThan(1); // some sections in the second column
  await button.click();
  await expect(page.locator('.sheet')).toHaveCSS('column-count', 'auto');
});
