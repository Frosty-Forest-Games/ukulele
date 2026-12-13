import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const sample = (id: string) => readFileSync(new URL(`./fixtures/songs/${id}.cho`, import.meta.url), 'utf8');

// The public-domain samples, added as if imported on this device.
test.beforeEach(async ({ page }) => {
  await page.goto('./');
  const songs = { 'cielito-lindo': sample('cielito-lindo'), kalinka: sample('kalinka') };
  await page.evaluate((userSongs) => {
    localStorage.clear();
    localStorage.setItem('ukulele-data', JSON.stringify({ version: 1, songs: {}, settings: {}, userSongs }));
  }, songs);
  await page.reload();
});

const column = (page: Page, word: string) => page.locator(`.wcol[data-word="${word}"]`).first();

test('respelled words sit right under their words', async ({ page }) => {
  await page.goto('./#/song/cielito-lindo');
  // Spanish: English letters and English meaning by default.
  await expect(page.getByRole('combobox', { name: 'Pronunciation' })).toHaveValue('en');
  await expect(page.getByRole('combobox', { name: 'Translation' })).toHaveValue('en');
  const col = column(page, 'cielito');
  await expect(col.locator('.extra-en')).toHaveText('syeh-LEE-toh');
  await expect(col.locator('.extra-mean-en')).toHaveText('little-sky');
  // Word and respelling start at the same place.
  const [w, e] = await Promise.all([col.locator('.wword').boundingBox(), col.locator('.extra-en').boundingBox()]);
  expect(Math.abs(w!.x - e!.x)).toBeLessThan(1);
  await expect(col.locator('.extra-ru')).toHaveCount(0);

  // Both pronunciations; the choice is remembered for this song.
  await page.getByRole('combobox', { name: 'Pronunciation' }).selectOption('en+ru');
  await expect(col.locator('.extra-ru')).toHaveText('сье́лито');
  await page.getByRole('combobox', { name: 'Translation' }).selectOption('off');
  await expect(col.locator('.extra-mean-en')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Pronunciation' })).toHaveValue('en+ru');
});

test('chords stay above the original words, at the right letter', async ({ page }) => {
  await page.goto('./#/song/kalinka');
  const col = column(page, 'малинка,');
  await expect(col.locator('.chord').filter({ hasText: 'Am' })).toBeVisible();
  const [chord, piece] = await Promise.all([
    col.locator('button.chord', { hasText: 'Am' }).boundingBox(),
    col.locator('.lyric', { hasText: 'линка,' }).boundingBox(),
  ]);
  expect(Math.abs(chord!.x - piece!.x)).toBeLessThan(1);
  // Russian song: English letters only.
  const options = await page.getByRole('combobox', { name: 'Pronunciation' }).locator('option').allTextContents();
  expect(options).toEqual(['Say: Off', 'Say: EN']);
});

test('P switches pronunciation; tapping a word explains it', async ({ page }) => {
  await page.goto('./#/song/cielito-lindo');
  await page.locator('body').press('p');
  await expect(page.getByRole('combobox', { name: 'Pronunciation' })).toHaveValue('ru');
  await page.locator('body').press('p');
  await expect(page.getByRole('combobox', { name: 'Pronunciation' })).toHaveValue('en+ru');

  await column(page, 'canta').locator('.wword').click();
  const popup = page.getByRole('dialog', { name: 'The word canta' });
  await expect(popup).toContainText('KAHN-tah');
  await expect(popup).toContainText('ка́нта');
  await expect(popup).toContainText('sing');
  await page.keyboard.press('Escape');
  await expect(popup).toHaveCount(0);
});

test('defaults per language in Settings', async ({ page }) => {
  await page.goto('./#/more');
  await page.getByRole('combobox', { name: 'Pronunciation for Spanish songs' }).selectOption('off');
  await page.getByRole('combobox', { name: 'Translation for Russian songs' }).selectOption('off');
  await page.goto('./#/song/cielito-lindo');
  await expect(page.getByRole('combobox', { name: 'Pronunciation' })).toHaveValue('off');
  await expect(page.locator('.extra-en')).toHaveCount(0);
  await page.goto('./#/song/kalinka');
  await expect(page.getByRole('combobox', { name: 'Translation' })).toHaveValue('off');
});

test('English songs without these lines have no switches', async ({ page }) => {
  await page.goto('./#/song/departed');
  await expect(page.getByRole('combobox', { name: 'Pronunciation' })).toHaveCount(0);
});

test('lines with pronunciation fit a phone screen', async ({ page }) => {
  await page.goto('./#/song/cielito-lindo');
  await page.getByRole('combobox', { name: 'Pronunciation' }).selectOption('en+ru');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
