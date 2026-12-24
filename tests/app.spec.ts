import { expect, test, type Page } from '@playwright/test';

const chordCard = (page: Page, name: string) =>
  page.locator('.chord-card').filter({ has: page.locator('.chord-card-name', { hasText: new RegExp(`^${name}$`) }) });

const openFirstSong = async (page: Page) => {
  await page.goto('./#/library');
  const title = (await page.locator('.song-card .song-title').first().textContent())!;
  await page.locator('.song-card .song-title').first().click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  return title;
};

test.beforeEach(async ({ page }) => {
  // Start every check with an empty device.
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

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
  await openFirstSong(page);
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

test('chords stay on their letters at the biggest text size', async ({ page }) => {
  await page.goto('./#/song/departed');
  const bigger = page.getByRole('button', { name: 'Bigger text' });
  while (await bigger.isEnabled()) await bigger.click();
  const off = await page.evaluate(
    () =>
      [...document.querySelectorAll('.chunk')].filter(
        (c) =>
          Math.abs(
            c.querySelector('.chord')!.getBoundingClientRect().left -
              c.querySelector('.lyric')!.getBoundingClientRect().left,
          ) > 0.5,
      ).length,
  );
  expect(off).toBe(0);
  // Text size is remembered.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Bigger text' })).toBeDisabled();
});

test('nothing sticks out sideways', async ({ page }) => {
  await page.goto('./#/library');
  const songLinks = await page
    .locator('.song-card .song-title')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
  expect(songLinks.length).toBeGreaterThan(0);
  const pages = ['./', './#/library', './#/library?view=artists', './#/more', ...songLinks.map((h) => './' + h)];
  for (const path of pages) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('search finds songs by title, artist and lyrics', async ({ page }) => {
  await page.goto('./#/library');
  const search = page.getByRole('searchbox', { name: 'Search songs' });
  await search.fill('skeleton');
  await expect(page.locator('.song-card')).toHaveCount(1);
  await search.fill('bridge city');
  await expect(page.locator('.song-card .song-title')).toHaveText(['Departed']);
  await search.fill('crimson blood'); // words from the lyrics
  await expect(page.locator('.song-card .song-title')).toHaveText(['Departed']);
  await search.fill('zzzz');
  await expect(page.getByText('No songs match "zzzz".')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.song-card')).toHaveCount(2);
});

test('filters narrow the list', async ({ page }) => {
  await page.goto('./#/library');
  await page.getByRole('button', { name: /Filters/ }).click();
  await page.getByLabel('Artist').selectOption('Sycamore Smith');
  await expect(page.locator('.song-card .song-title')).toHaveText(['The Man With The Skeleton Arms']);
  await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('.song-card')).toHaveCount(2);
});

test('status and favourite from the ⋯ menu, remembered after reload', async ({ page }) => {
  await page.goto('./#/library');
  await page.getByRole('button', { name: 'Options for Departed' }).click();
  await page.getByRole('menuitemradio', { name: 'Learning' }).click();
  await expect(page.locator('.song-card', { hasText: 'Departed' }).locator('.status-badge')).toHaveText('Learning');
  await page.getByRole('button', { name: 'Options for Departed' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Add to Favorites' }).click();

  await page.reload();
  await page.getByRole('tab', { name: /Learning/ }).click();
  await expect(page.locator('.song-card .song-title')).toHaveText(['Departed']);
  await page.getByRole('tab', { name: /Favorites/ }).click();
  await expect(page.locator('.song-card .song-title')).toHaveText(['Departed']);

  // The Learning shelf on Home.
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await expect(page.locator('.home-section', { hasText: 'Learning now' }).locator('.song-title')).toHaveText([
    'Departed',
  ]);
});

test('archived songs are hidden, and can be restored', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByLabel('Status').selectOption('archived');
  await page.goto('./#/library');
  await expect(page.locator('.song-card .song-title')).toHaveText(['The Man With The Skeleton Arms']);
  await page.getByRole('tab', { name: /Archive/ }).click();
  await expect(page.locator('.song-card .song-title')).toHaveText(['Departed']);
  await page.getByRole('button', { name: 'Options for Departed' }).click();
  await page.getByRole('menuitemradio', { name: 'To learn' }).click();
  await expect(page.getByText('The archive is empty')).toBeVisible();
});

test('long-press on a song opens its menu on a phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phone only');
  await page.goto('./#/library');
  const card = page.locator('.song-card', { hasText: 'Departed' });
  const box = (await card.boundingBox())!;
  const at = { clientX: box.x + 40, clientY: box.y + box.height / 2, pointerType: 'touch', isPrimary: true };
  await card.dispatchEvent('pointerdown', at);
  await page.waitForTimeout(700);
  await card.dispatchEvent('pointerup', at);
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page).toHaveURL(/#\/library/); // the song did not open
});

test('artist pages open from the song card and the song page', async ({ page }) => {
  await page.goto('./#/library');
  await page.locator('.song-card', { hasText: 'Departed' }).getByRole('link', { name: 'Bridge City Sinners' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bridge City Sinners' })).toBeVisible();
  await expect(page.locator('.song-card .song-title')).toHaveText(['Departed']);
  await expect(page.getByRole('link', { name: 'Search on Spotify' })).toHaveAttribute(
    'href',
    'https://open.spotify.com/search/Bridge%20City%20Sinners',
  );

  await page.goto('./#/song/the-man-with-the-skeleton-arms');
  // The Spotify phone app searches for the last part of the link, so it must be title + artist.
  await expect(page.getByRole('link', { name: 'Search on Spotify' })).toHaveAttribute(
    'href',
    'https://open.spotify.com/search/The%20Man%20With%20The%20Skeleton%20Arms%20Sycamore%20Smith',
  );
  await page.getByRole('link', { name: 'Sycamore Smith' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sycamore Smith' })).toBeVisible();

  await page.goto('./#/library?view=artists');
  await expect(page.locator('.song-card')).toHaveCount(2);
});

test('transpose changes every chord and is remembered', async ({ page }) => {
  await page.goto('./#/song/departed');
  const first = page.locator('.chunk .chord').first();
  await expect(first).toHaveText('Am');
  await page.getByRole('button', { name: 'Transpose up a half-step' }).click();
  await expect(first).toHaveText('Bbm');
  await expect(page.getByText('Key Bbm (from Am)')).toBeVisible();
  await page.getByRole('button', { name: 'Transpose up a half-step' }).click();
  await expect(first).toHaveText('Bm');
  await expect(page.getByTestId('shift')).toHaveText('+1 tone');
  await page.reload();
  await expect(page.locator('.chunk .chord').first()).toHaveText('Bm');
  await page.getByRole('button', { name: 'Back to the original key' }).click();
  await expect(page.locator('.chunk .chord').first()).toHaveText('Am');
});

test('lyrics-only and chords-only views', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByLabel('View').selectOption('lyrics');
  await expect(page.locator('.sheet .chord')).toHaveCount(0);
  await expect(page.getByText('Waiting for that crimson blood').first()).toBeVisible();
  await page.getByLabel('View').selectOption('chords-only');
  await expect(page.getByText('Waiting for that crimson blood')).toHaveCount(0);
  await expect(page.locator('.sheet .chord').first()).toBeVisible();
});

test('words split by a wide chord are joined with a dash', async ({ page }) => {
  await page.goto('./#/song/departed');
  expect(await page.locator('.chunk.mid-word').count()).toBeGreaterThan(0);
});

test('auto-scroll moves the page; tapping the song pauses it', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Scroll', exact: true }).click();
  await page.getByLabel('Scroll speed').fill('20');
  await page.waitForTimeout(800);
  const y1 = await page.evaluate(() => window.scrollY);
  expect(y1).toBeGreaterThan(0);
  // Tap the song (the page is moving, so tap at once rather than wait for it to settle).
  await page.locator('.sheet-wrap').dispatchEvent('click');
  await expect(page.getByText('Paused. Tap the song to continue.')).toBeVisible();
  const y2 = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBe(y2);
});

test('dark mode can be switched on and is remembered', async ({ page }) => {
  await page.goto('./#/more');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(27, 23, 20)');
});

test('chord section above the song: every chord, follows transpose, can be folded', async ({ page }) => {
  await page.goto('./#/song/departed');
  const names = page.locator('.chord-card-name');
  await expect(names.first()).toHaveText('Am');
  expect(await names.count()).toBe(14);
  await expect(page.locator('.chord-card .chord-diagram').first()).toBeVisible();
  await page.getByRole('button', { name: 'Transpose up a half-step' }).click();
  await expect(names.first()).toHaveText('Bbm');
  await page.getByRole('button', { name: /Chords in this song/ }).click();
  await expect(names).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: /Chords in this song/ })).toHaveAttribute('aria-expanded', 'false');
});

test('tapping a chord shows it; a preferred version is used everywhere', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.locator('.chunk button.chord', { hasText: /^Am$/ }).first().click();
  const popup = page.getByRole('dialog', { name: 'Am chord' });
  await expect(popup).toBeVisible();
  await expect(popup.getByText('Notes: A C E')).toBeVisible();
  await expect(popup.getByText(/^1 of \d+/)).toBeVisible();
  await expect(popup.getByText('standard')).toBeVisible();
  await popup.getByRole('button', { name: 'Next version' }).click();
  await expect(popup.getByText(/^2 of \d+/)).toBeVisible();
  const second = await popup.locator('.chord-diagram').getAttribute('aria-label');
  await popup.getByRole('button', { name: 'Make preferred' }).click();
  await expect(popup.getByText('★ preferred')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();

  // The chord section and the other song now show the preferred version.
  await expect(chordCard(page, 'Am').locator('.chord-diagram')).toHaveAttribute(
    'aria-label',
    second!.replace('Am chord: ', ''),
  );
  await page.goto('./#/chords?c=Am');
  await page.reload();
  await page.goto('./#/song/departed');
  await page.locator('.chunk button.chord', { hasText: /^Am$/ }).first().click();
  await expect(page.getByRole('dialog').getByText(/^2 of \d+/)).toBeVisible();
});

test('a version for one song only', async ({ page }) => {
  await page.goto('./#/song/departed');
  await chordCard(page, 'E7').click();
  const popup = page.getByRole('dialog', { name: 'E7 chord' });
  await popup.getByRole('button', { name: 'Next version' }).click();
  await popup.getByRole('button', { name: 'Use in this song only' }).click();
  await expect(popup.getByText('this song', { exact: true })).toBeVisible();
  await popup.getByRole('button', { name: 'Close' }).click();
  await chordCard(page, 'E7').click();
  await expect(page.getByRole('dialog').getByText(/^2 of \d+/)).toBeVisible();
});

test('chord library: pick root and type, or type a name', async ({ page }) => {
  await page.goto('./#/chords');
  await expect(page.getByRole('heading', { level: 2, name: 'C', exact: true })).toBeVisible();
  await expect(page.getByText('C major = C E G')).toBeVisible();
  await page.getByRole('group', { name: 'Root note' }).getByRole('button', { name: 'A#/Bb' }).click();
  await page.getByRole('group', { name: 'Chord type' }).getByRole('button', { name: 'm7', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Bbm7' })).toBeVisible();
  await expect(page.getByText('Bb m7 = Bb Db F Ab')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Type a chord name' }).fill('Fmaj7');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Fmaj7' })).toBeVisible();
  expect(await page.locator('.version').count()).toBeGreaterThan(3);
  await page.getByRole('searchbox', { name: 'Type a chord name' }).fill('hello');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page.getByText(`can't read "hello"`)).toBeVisible();
});

test('star a version in the library: songs use it', async ({ page }) => {
  await page.goto('./#/chords?c=Am');
  await page.getByRole('button', { name: 'Make version 3 preferred' }).click();
  await expect(page.getByRole('button', { name: 'Version 3 is preferred' })).toBeVisible();
  const label = await page.locator('.version').nth(2).locator('.chord-diagram').getAttribute('aria-label');
  await page.goto('./#/song/departed');
  await expect(chordCard(page, 'Am').locator('.chord-diagram')).toHaveAttribute(
    'aria-label',
    label!.replace('Am chord: ', ''),
  );
});

test('my chords make songs playable', async ({ page }) => {
  await page.goto('./#/chords?tab=mine');
  await expect(page.getByText('No chords ticked yet.')).toBeVisible();
  // Tick every chord The Man With The Skeleton Arms uses.
  for (const name of ['F', 'C', 'Dm']) {
    await page.getByRole('button', { name, exact: true }).click();
  }
  for (const name of ['Gm', 'A#']) {
    await page.goto(`./#/chords?c=${encodeURIComponent(name)}`);
    await page.getByLabel('I can play this chord').check();
  }
  await page.goto('./#/chords?tab=mine');
  await page.getByRole('link', { name: 'Songs you can play now: 1' }).click();
  await expect(page.locator('.song-card .song-title')).toHaveText(['The Man With The Skeleton Arms']);
  await expect(page.locator('.song-card .playable-badge')).toHaveText('✓ playable');
});

test('tuning and left-handed redraw the diagrams', async ({ page }) => {
  await page.goto('./#/chords?c=G');
  const first = page.locator('.version').first().locator('.chord-diagram');
  await expect(first).toHaveAttribute('aria-label', 'G chord: G open, C 2nd fret, E 3rd fret, A 2nd fret');
  await page.getByLabel('Tuning').selectOption('baritone');
  await expect(first).toHaveAttribute('aria-label', 'G chord: D open, G open, B open, E 3rd fret');
  const xBefore = await first.locator('.cd-name').first().getAttribute('x');
  await page.getByLabel('Left-handed').check();
  const xAfter = await first.locator('.cd-name').first().getAttribute('x');
  expect(Number(xAfter)).toBeGreaterThan(Number(xBefore));
  // The setting is shared with More → Settings.
  await page.goto('./#/more');
  await expect(page.getByLabel('Tuning')).toHaveValue('baritone');
  await expect(page.getByLabel('Left-handed')).toBeChecked();
});

test('old links to Strumming and Reading tabs open their part of Basics', async ({ page }) => {
  for (const [tab, title] of [['strum', 'Strumming'], ['tabs', 'Reading tabs']]) {
    await page.goto(`./#/chords?tab=${tab}`);
    await expect(page.getByRole('tab', { name: 'Basics' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { level: 2, name: title })).toBeInViewport();
  }
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // let the offline helper take control of the page
  await context.setOffline(true);
  await page.goto('./#/library');
  await page.reload();
  await openFirstSong(page);
  await expect(page.locator('.chunk').first()).toBeVisible();
  await context.setOffline(false);
});

test('pointing at a chord shows its chart (computer)', async ({ page }, info) => {
  test.skip(info.project.name !== 'computer', 'phones have no pointer: tap opens the chord window');
  await page.goto('./#/song/departed');
  const chord = page.locator('.sheet .chord', { hasText: 'F7' }).first();
  await chord.hover();
  const card = page.getByTestId('chord-hover');
  await expect(card).toBeVisible();
  await expect(card).toContainText('F7');
  await expect(card.locator('svg')).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(card).toHaveCount(0);
});

test('my key: keep a transposed version as the song\'s main one', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/song/departed');
  await page.reload();
  const first = page.locator('.chunk .chord').first();
  const up = page.getByRole('button', { name: 'Transpose up a half-step' });
  await up.click();
  await up.click();
  await page.getByRole('button', { name: 'My key' }).click();
  await expect(page.getByRole('button', { name: 'My key' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.song-facts')).toContainText('Key Bm · my key (original Am)');

  // Trying another key, then leaving: the song opens in my key again.
  await up.click();
  await expect(first).toHaveText('Cm');
  await page.getByRole('button', { name: 'Back to my key (Bm)' }).click();
  await expect(first).toHaveText('Bm');
  await up.click();
  await page.goto('./#/library');
  await page.goto('./#/song/departed');
  await expect(page.locator('.chunk .chord').first()).toHaveText('Bm');

  // Tapping it again stops using it.
  await page.getByRole('button', { name: 'My key' }).click();
  await page.getByRole('button', { name: 'Back to the original key' }).click();
  await expect(first).toHaveText('Am');
  await expect(page.getByRole('button', { name: 'My key' })).toHaveCount(0);
});
