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

test('performance mode: big text, page turns by tap and keys', async ({ page }) => {
  await seed(page, {});
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Perform' }).click();
  const perf = page.getByRole('dialog', { name: 'Performing Departed' });
  await expect(perf).toBeVisible();
  // The menu is covered.
  const navBox = (await page.getByRole('navigation').boundingBox())!;
  const onTop = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.perf'),
    [navBox.x + navBox.width / 2, navBox.y + navBox.height / 2],
  );
  expect(onTop).toBe(true);
  const scroller = page.getByTestId('perf-scroll');
  const ratio = () =>
    scroller.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize));
  await expect.poll(ratio).toBeCloseTo(1.6);
  const top = () => scroller.evaluate((el) => el.scrollTop);

  await page.keyboard.press('PageDown');
  await expect.poll(top).toBeGreaterThan(200);
  const afterKey = await top();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(top).toBeLessThan(afterKey);
  await expect.poll(top).toBe(0);

  // Tap the right edge: next page. Left edge: back.
  const box = (await scroller.boundingBox())!;
  await page.mouse.click(box.x + box.width - 10, box.y + box.height / 2);
  await expect.poll(top).toBeGreaterThan(200);
  await page.mouse.click(box.x + 10, box.y + box.height / 2);
  await expect.poll(top).toBe(0);

  // Middle: hide and show the top bar.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(perf.getByRole('button', { name: 'Exit' })).toHaveCount(0);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await perf.getByRole('button', { name: 'Bigger text' }).click();
  await expect.poll(ratio).toBeCloseTo(1.8);

  await page.keyboard.press('Escape');
  await expect(perf).toHaveCount(0);
});
