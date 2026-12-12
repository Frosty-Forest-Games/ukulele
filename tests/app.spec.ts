import { expect, test } from '@playwright/test';

test('every main section opens from the menu', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  for (const name of ['Library', 'Practice', 'Chords', 'More', 'Home']) {
    await page.getByRole('navigation').getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('menu is a bottom bar on phones and a sidebar on computers', async ({ page }, info) => {
  await page.goto('./');
  const nav = await page.getByRole('navigation').boundingBox();
  const viewport = page.viewportSize()!;
  if (info.project.name === 'phone') {
    expect(nav!.y + nav!.height).toBeGreaterThanOrEqual(viewport.height - 1);
    expect(nav!.width).toBeGreaterThanOrEqual(viewport.width - 1);
  } else {
    expect(nav!.x).toBe(0);
    expect(nav!.height).toBeGreaterThanOrEqual(viewport.height - 1);
  }
});

test('a song opens and each chord sits right above its letter', async ({ page }) => {
  await page.goto('./#/library');
  const first = page.locator('.song-card').first();
  const title = (await first.locator('.song-title').textContent())!;
  await first.click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const chunks = page.locator('.chunk');
  const count = await chunks.count();
  expect(count).toBeGreaterThan(5);
  for (let i = 0; i < count; i++) {
    const chord = await chunks.nth(i).locator('.chord').boundingBox();
    const lyric = await chunks.nth(i).locator('.lyric').boundingBox();
    expect(Math.abs(chord!.x - lyric!.x)).toBeLessThan(1);
    expect(chord!.y).toBeLessThan(lyric!.y);
  }
});

test('nothing sticks out sideways on a phone', async ({ page }) => {
  await page.goto('./#/library');
  const songLinks = await page.locator('.song-card').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
  expect(songLinks.length).toBeGreaterThan(0);
  for (const path of ['./', './#/library', './#/more', ...songLinks.map((h) => './' + h)]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // let the offline helper take control of the page
  await context.setOffline(true);
  await page.goto('./#/library');
  await page.reload();
  await page.locator('.song-card').first().click();
  await expect(page.locator('.chunk').first()).toBeVisible();
  await context.setOffline(false);
});
