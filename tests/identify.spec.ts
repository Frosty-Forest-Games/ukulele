import { expect, test, type Page } from '@playwright/test';
import { answer } from './dialog';

const SONG = '{title: Own test}\n{artist: Me}\n\n{start_of_verse: Verse}\n[Am]Hello my [G]darling\n{end_of_verse}\n';

async function seed(page: Page, extra: object = {}) {
  await page.goto('./');
  await page.evaluate(
    (d) => localStorage.setItem('ukulele-data', JSON.stringify(d)),
    { version: 1, songs: {}, settings: {}, userSongs: { 'own-test': SONG }, ...extra },
  );
  await page.reload();
}
const fret = (page: Page, string: string, n: number) => page.getByRole('button', { name: `${string} string, fret ${n}`, exact: true });
const identify = (page: Page) => page.getByRole('button', { name: 'Identify', exact: true }).click();
const spooky = { s: { name: 'Spooky C', tuning: 'standard', frets: [0, 0, 0, 4], created: 1 } };

test('identify: open strings are C6 and also Am7; opens in Find with my shape', async ({ page }) => {
  await seed(page);
  await page.goto('./#/chords');
  await page.getByRole('tab', { name: 'Identify' }).click();
  await identify(page);
  await expect(page.getByTestId('identified')).toHaveText('C6');
  await expect(page.getByTestId('identified')).toBeInViewport();
  await expect(page.locator('.identify-result')).toContainText('Notes: C E G A');
  await expect(page.locator('.identify-result .chip')).toHaveText(['Am7']);
  await page.getByRole('link', { name: 'Open in Find' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'C6' })).toBeVisible();
  const first = page.locator('.version').first();
  await expect(first).toHaveClass(/current/);
  await expect(first.getByText('yours')).toBeVisible();
  await expect(first.locator('svg.chord-diagram')).toHaveAttribute('aria-label', /G open, C open, E open, A open/);
  expect(await page.locator('.version').count()).toBeGreaterThan(3);
  // Back: the dots and the answer are still there.
  await page.goBack();
  await expect(page.getByTestId('identified')).toHaveText('C6');
});

test('identify: dots, one per string, removing, muting, higher frets', async ({ page }) => {
  await seed(page);
  await page.goto('./#/chords?tab=identify');
  const shape = page.getByTestId('identify-shape');
  await fret(page, 'A', 3).click();
  await expect(shape).toHaveText('G open · C open · E open · A fret 3');
  await fret(page, 'A', 2).click();
  await expect(shape).toHaveText('G open · C open · E open · A fret 2');
  await fret(page, 'A', 2).click();
  await expect(shape).toHaveText('G open · C open · E open · A open');
  await page.getByRole('button', { name: /^G string: open/ }).click();
  await expect(shape).toHaveText('G muted · C open · E open · A open');
  await page.getByRole('button', { name: /^G string: muted/ }).click();
  await expect(page.getByRole('button', { name: 'Lower frets' })).toBeDisabled();
  await page.getByRole('button', { name: 'Higher frets' }).click();
  await page.getByRole('button', { name: 'Higher frets' }).click();
  await fret(page, 'A', 7).click();
  await fret(page, 'E', 8).click();
  await fret(page, 'C', 7).click();
  await expect(shape).toHaveText('G open · C fret 7 · E fret 8 · A fret 7'); // G G C E
  await identify(page);
  await expect(page.getByTestId('identified')).toHaveText('C');
  // An unusual shape the app wouldn't suggest can still be starred and is then used.
  await page.getByRole('link', { name: 'Open in Find' }).click();
  await page.getByRole('button', { name: 'Make version 1 preferred' }).click();
  await expect(page.getByRole('button', { name: 'Version 1 is preferred' })).toBeVisible();
});

test('identify follows left-handed and tuning', async ({ page }) => {
  await seed(page, { settings: { leftHanded: true, tuning: 'baritone' } });
  await page.goto('./#/chords?tab=identify');
  await expect(page.locator('.neck-name')).toHaveText(['E', 'B', 'G', 'D']);
  await fret(page, 'E', 3).click();
  await identify(page);
  await expect(page.getByTestId('identified')).toHaveText('G');
});

test('save my own chord, rename it, and delete it', async ({ page }) => {
  await seed(page);
  await page.goto('./#/chords?tab=identify');
  await fret(page, 'G', 2).click();
  await fret(page, 'C', 3).click();
  await fret(page, 'E', 1).click();
  await fret(page, 'A', 3).click(); // A Eb F C = F7
  await identify(page);
  await expect(page.getByTestId('identified')).toHaveText('F7');
  await expect(page.getByRole('button', { name: 'Save to My chords' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear' }).click();
  await fret(page, 'C', 4).click();
  await fret(page, 'E', 2).click();
  await fret(page, 'A', 3).click(); // G E F# C
  await identify(page);
  await expect(page.getByTestId('identified')).toHaveText('C with an added F#');
  await page.getByRole('button', { name: 'Save to My chords' }).click();
  await expect(page.locator('.dialog input')).toHaveValue('C add#4');
  // A name that is already a chord is refused, then asked again.
  await page.locator('.dialog input').fill('Am');
  await page.locator('.dialog-ok').click();
  await expect(page.locator('.dialog')).toContainText('already a chord');
  await answer(page, true, 'Spooky C');
  await page.getByRole('link', { name: 'See it in My chords' }).click();

  const group = page.getByRole('region', { name: 'My own chords' });
  await expect(group.locator('.own-chord-name')).toHaveText(['Spooky C']);
  await group.getByRole('button', { name: 'Rename Spooky C' }).click();
  await answer(page, true, 'Haunted C');
  await page.reload();
  await expect(group.locator('.own-chord-name')).toHaveText(['Haunted C']);
  await group.getByRole('button', { name: 'Delete Haunted C' }).click();
  await answer(page, true, undefined, 'Delete your chord');
  await expect(group.locator('.own-chord-name')).toHaveCount(0);
});

test('my own chord in a song: picker, chart, transposing, warning', async ({ page }) => {
  await seed(page, { ownChords: { ...spooky, d: { name: 'Cdim add4', tuning: 'standard', frets: [2, 3, 1, 3], created: 2 } } });
  await page.goto('./#/song/own-test/edit');
  for (const [old, name] of [['Am', 'Spooky C'], ['G', 'Cdim add4']]) {
    await page.getByRole('button', { name: `Chord ${old}`, exact: true }).click();
    await page.getByRole('button', { name: 'Change' }).click();
    const box = page.getByRole('dialog');
    await box.getByRole('group', { name: 'My own chords' }).getByRole('button', { name, exact: true }).click();
    await expect(box.locator('.picker-preview svg')).toBeVisible();
    await box.getByRole('button', { name: `Use ${name}` }).click();
  }
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Own test' })).toBeVisible();
  const names = page.locator('.chord-section .chord-card-name');
  await expect(names).toHaveText(['Spooky C', 'Cdim add4']);
  await expect(page.locator('.own-warning')).toHaveCount(0);
  await page.locator('.sheet .chord', { hasText: 'Spooky C' }).click();
  const popup = page.getByRole('dialog', { name: 'Spooky C chord' });
  await expect(popup.locator('svg.chord-diagram')).toHaveAttribute('aria-label', /G open, C open, E open, A 4th fret/);
  await popup.getByRole('button', { name: 'Close' }).click();

  const up = page.getByRole('button', { name: 'Transpose up a half-step' });
  await up.click();
  await up.click();
  await expect(names).toHaveText(['Spooky C +2', 'Ddim add4']);
  await expect(page.locator('.own-warning li')).toHaveCount(1);
  await expect(page.locator('.own-warning')).toContainText("Spooky C can't be played in this key");
});

test('renaming a chord also renames it in songs', async ({ page }) => {
  await seed(page, { ownChords: spooky, userSongs: { 'own-test': SONG.replace('[Am]', '[Spooky C]') } });
  await page.goto('./#/chords?tab=mine');
  await page.getByRole('button', { name: 'Rename Spooky C' }).click();
  await answer(page, true, 'Haunted C');
  await page.goto('./#/song/own-test');
  await expect(page.locator('.sheet .chord').first()).toHaveText('Haunted C');
  await expect(page.locator('.chord-section .chord-card-name').first()).toHaveText('Haunted C');
});

test('basics: jump between parts, keys, neck notes', async ({ page }) => {
  await seed(page);
  await page.goto('./#/chords?tab=basics');
  const jump = page.getByRole('navigation', { name: 'Jump to' });
  for (const [button, title] of [
    ['Fingerpicking', 'Fingerpicking patterns'],
    ['Notes on the neck', 'Notes on the neck'],
    ['Chords that go together', 'Chords that go together'],
    ['Chord names', 'Chord names explained'],
    ['Reading tabs', 'Reading tabs'],
    ['Strumming', 'Strumming'],
  ]) {
    await jump.getByRole('button', { name: button, exact: true }).click();
    await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeInViewport();
  }
  await expect(page.getByRole('heading', { name: /Island strum/ })).toBeAttached();
  await page.getByRole('button', { name: 'Hear Cdim', exact: true }).click();

  const together = page.locator('#basics-together');
  await expect(together.locator('.chord-card-name')).toHaveText(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
  await together.getByRole('button', { name: 'Eb', exact: true }).click();
  await expect(together.locator('.chord-card-name')).toHaveText(['Eb', 'Fm', 'Gm', 'Ab', 'Bb', 'Cm', 'Ddim']);
  await together.getByRole('button', { name: /^Minor/ }).click();
  await together.getByRole('button', { name: 'Am', exact: true }).click();
  await expect(together.locator('.progression-chords').first()).toHaveText('Am – Dm – E7 – Am');
  await together.getByRole('button', { name: 'Hear Am Dm E7 Am' }).click();

  const neck = page.locator('#basics-neck');
  await expect(neck.locator('tbody tr').nth(3).locator('td')).toHaveText(['A#/Bb', 'D#/Eb', 'G', 'C']);
  await neck.getByLabel('Tuning').selectOption('baritone');
  await expect(neck.locator('tbody tr').nth(3).locator('td')).toHaveText(['F', 'A#/Bb', 'D', 'G']);
  await expect(page.locator('#basics-picking .pattern').first()).toContainText('DGBE');
});

test('the new pages fit the screen width', async ({ page }) => {
  await seed(page, { ownChords: spooky });
  for (const url of ['?tab=identify&shape=5,1,10,6&done=1', '?tab=mine', '?tab=basics', '']) {
    await page.goto(`./#/chords${url}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Chords' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0);
  }
});
