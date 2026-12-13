import { answer } from './dialog';
import { expect, test } from '@playwright/test';

test('make a setlist, add, reorder, and play it through', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/more');
  await page.reload();
  await page.getByRole('link', { name: 'Open setlists' }).click();
  await page.getByLabel('Name for a new setlist').fill('Friday jam');
  await page.getByRole('button', { name: 'New setlist' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Friday jam' })).toBeVisible();

  const find = page.getByLabel('Find a song to add');
  await find.fill('departed');
  await page.getByRole('button', { name: 'Add Departed' }).click();
  await find.fill('skeleton');
  await page.getByRole('button', { name: /^Add The Man With/ }).click();
  const rows = page.locator('.setlist-songs li');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Departed');

  await page.getByRole('button', { name: /^Move The Man With.* up$/ }).click();
  await expect(rows.first()).toContainText('Skeleton Arms');

  await page.getByRole('link', { name: 'Play through' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Man With The Skeleton Arms' })).toBeVisible();
  await expect(page.getByTestId('setlist-pos')).toHaveText('1 of 2');
  await page.getByRole('link', { name: 'Next song: Departed' }).last().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  await expect(page.getByTestId('setlist-pos')).toHaveText('2 of 2');
  await expect(page.getByText("That's the end of Friday jam")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Rename and delete.
  await page.getByRole('link', { name: /Friday jam/ }).first().click();
  await page.getByRole('button', { name: 'Rename setlist' }).click();
  await page.getByLabel('Setlist name').fill('Gig');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gig' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete setlist' }).click();
  await answer(page, true);
  await expect(page.getByText('No setlists yet.')).toBeVisible();
});

test('add a song to a setlist from the song page and the library', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/song/departed');
  await page.reload();
  await page.getByRole('button', { name: 'Setlist', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New setlist…' }).click();
  await answer(page, true, 'Campfire');
  await page.getByRole('button', { name: 'Setlist', exact: true }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: 'Campfire' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');

  await page.goto('./#/library');
  await page.getByRole('button', { name: /^Options for The Man With/ }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Campfire' }).click();
  await page.getByRole('link', { name: 'Setlists' }).click();
  await expect(page.getByRole('link', { name: /Campfire/ })).toContainText('2 songs');
});

test('playing through: scrolling carries on to the next song', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() =>
    localStorage.setItem(
      'ukulele-data',
      JSON.stringify({
        version: 1,
        songs: {},
        settings: {},
        userSongs: {},
        setlists: { s1: { name: 'Jam', songs: ['departed', 'the-man-with-the-skeleton-arms'], created: 1 } },
      }),
    ),
  );
  await page.reload();
  await page.goto('./#/song/departed?set=s1');
  // Without scrolling, the next song opens still.
  await page.getByRole('link', { name: /^Next song:/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Man With The Skeleton Arms' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scroll', exact: true })).toBeVisible();
  // With scrolling on, going on keeps it on.
  await page.getByRole('link', { name: /^Previous song:/ }).click();
  await page.getByRole('button', { name: 'Scroll', exact: true }).click();
  await page.getByRole('link', { name: /^Next song:/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Man With The Skeleton Arms' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause scrolling' })).toBeVisible();
});

test('reorder a setlist by dragging', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() =>
    localStorage.setItem(
      'ukulele-data',
      JSON.stringify({
        version: 1,
        songs: {},
        settings: {},
        userSongs: {},
        setlists: { s1: { name: 'Jam', songs: ['departed', 'the-man-with-the-skeleton-arms'], created: 1 } },
      }),
    ),
  );
  await page.reload();
  await page.goto('./#/setlist/s1');
  const rows = page.locator('.setlist-songs li');
  await expect(rows.first()).toContainText('Departed');
  const handle = rows.first().locator('.drag-handle');
  const from = (await handle.boundingBox())!;
  const target = (await rows.nth(1).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, target.y + target.height - 4, { steps: 8 });
  await expect(rows.first()).toContainText('Skeleton Arms'); // moves while dragging
  await page.mouse.up();
  await expect(page.locator('.setlist-songs li.dragging')).toHaveCount(0);
  await expect(rows.first()).toContainText('Skeleton Arms');
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ukulele-data')!).setlists.s1.songs))
    .toEqual(['the-man-with-the-skeleton-arms', 'departed']);
});
