import { answer } from './dialog';
import { expect, test } from '@playwright/test';

const SHEET = `Oh Susanna Chords by Stephen Foster
Key: G

[Verse 1]
G                          D
I come from Alabama with a banjo on my knee
G                    D        G
I'm going to Louisiana, my true love for to see

[Chorus]
C              G         D
Oh, Susanna, don't you cry for me
`;

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

test('paste a song, check the preview, save it', async ({ page }) => {
  await page.goto('./#/library');
  await page.getByRole('link', { name: 'Add a song' }).click();
  await expect(page.getByRole('heading', { name: 'Add a song' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Paste the song here' }).fill(SHEET);

  const preview = page.locator('.import-preview');
  await expect(preview.locator('.preview-title')).toHaveText('Oh Susanna · Stephen Foster');
  await expect(preview).toContainText('English · Key G · 3 chords');
  await expect(page.getByText('Detected from the words: English')).toBeVisible();
  await expect(preview.locator('.lyric-line').first()).toContainText('I come from Alabama');

  await page.getByRole('textbox', { name: 'Spotify link' }).fill('https://open.spotify.com/track/abc');
  await page.getByRole('button', { name: 'Save song' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Oh Susanna' })).toBeVisible();
  await expect(page).toHaveURL(/#\/song\/oh-susanna$/);
  await expect(page.getByText('Added in the app on this device')).toBeVisible();
  await expect(page.getByRole('link', { name: /Spotify/ })).toHaveAttribute('href', 'https://open.spotify.com/track/abc');

  // In the Library, and its artist page.
  await page.goto('./#/library');
  await expect(page.locator('.song-card', { hasText: 'Oh Susanna' })).toBeVisible();
  await page.goto('./#/library?tab=artists');
  await expect(page.getByText('Stephen Foster')).toBeVisible();

  // Pasting it again warns about a second copy.
  await page.goto('./#/import');
  await page.getByRole('textbox', { name: 'Paste the song here' }).fill(SHEET);
  await expect(page.getByText('You already have')).toBeVisible();
});

test('typed title and language win; save and fix chords; delete', async ({ page }) => {
  await page.goto('./#/import');
  await page.getByRole('textbox', { name: 'Paste the song here' }).fill(
    'Am          E7\nКалинка, калинка, калинка моя\nE7               Am\nВ саду ягода малинка, малинка моя',
  );
  await expect(page.getByText('No title found: type one above.')).toBeVisible();
  await expect(page.getByText('Detected from the words: Russian')).toBeVisible();
  await page.getByRole('textbox', { name: 'Title' }).fill('Kalinka');
  await page.getByRole('combobox', { name: 'Artist' }).fill('Folk song');
  await expect(page.getByText('No title found')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save and fix chords' }).click();

  await expect(page.getByRole('heading', { name: 'Edit: Kalinka' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete song' }).click();
  await answer(page, true);
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await expect(page.locator('.song-card', { hasText: 'Kalinka' })).toHaveCount(0);
});

test('a song file can be pasted too', async ({ page }) => {
  await page.goto('./#/more');
  await page.getByRole('link', { name: 'Add a song' }).click();
  await page.getByRole('textbox', { name: 'Paste the song here' }).fill(
    '{title: Cielito Lindo}\n{artist: Quirino Mendoza}\n{language: es}\n\n[C]De la Sierra Morena, [G7]cielito lindo',
  );
  await expect(page.locator('.preview-title')).toHaveText('Cielito Lindo · Quirino Mendoza');
  await expect(page.getByText('Detected from the words')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save song' }).click();
  await expect(page.locator('.song-sub')).toContainText('ES');
});

test('the import screen fits the screen', async ({ page }) => {
  await page.goto('./#/import');
  await page.getByRole('textbox', { name: 'Paste the song here' }).fill('a'.repeat(300));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
