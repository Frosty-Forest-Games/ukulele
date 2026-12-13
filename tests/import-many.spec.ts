import { expect, test } from '@playwright/test';

const PASTE = `River Song
The Test Band

[Verse]
C        G
Down by the river
Am       F
Waiting for the rain
---
Hill Song
The Test Band

Am       Dm
Up on the hill
E7       Am
Under the sky
---
D   A
No title on this one at all
G   D
Just some words`;

test('add several songs at once from pasted text and files', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/more');
  await page.reload();
  await page.getByRole('link', { name: 'add several songs at once' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Add several songs' })).toBeVisible();

  await page.getByLabel('Paste songs here').fill(PASTE);
  await page.getByRole('button', { name: 'Find songs in the text' }).click();
  await page.locator('input[type=file]').setInputFiles([
    { name: 'Moon_Song.cho', mimeType: 'text/plain', buffer: Buffer.from('{artist: Luna}\n[C]Over the [G]moon we [Am]go') },
    { name: 'two.cho', mimeType: 'text/plain', buffer: Buffer.from('{title: Sun A}\n{artist: Sol}\n[C]one [G]two\n{title: Sun B}\n{artist: Sol}\n[F]three [C]four') },
  ]);
  await expect(page.getByRole('heading', { name: 'Found 6 songs' })).toBeVisible();
  const items = page.locator('.bulk-item');
  await expect(items.nth(0)).toContainText('River Song');
  await expect(items.nth(2)).toContainText('Untitled');
  await expect(items.nth(2)).toContainText('No title found');
  await expect(items.nth(3)).toContainText('Moon Song'); // from the file name
  await expect(items.nth(4)).toContainText('Sun A');

  // Give the third a title; leave the fifth out.
  await page.getByLabel('Title for song 3').fill('Plain Song');
  await expect(items.nth(2)).toContainText('Plain Song');
  await page.getByLabel('Include Sun A').uncheck();
  await page.getByRole('button', { name: 'Save 5 songs' }).click();

  await expect(page.getByRole('status')).toContainText('Added 5 songs');
  await page.getByRole('button', { name: 'Make a setlist of these' }).click();
  await expect(page.locator('.setlist-songs li')).toHaveCount(5);
  await page.getByRole('link', { name: /Hill Song/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hill Song' })).toBeVisible();
  const words = (
    await page.locator('.sheet').evaluate((el) => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('.chord').forEach((c) => c.remove());
      return copy.textContent ?? '';
    })
  ).replace(/\s+/g, ' ');
  expect(words).toContain('Up on the hill');
  expect(words).toContain('Under the sky');
});
