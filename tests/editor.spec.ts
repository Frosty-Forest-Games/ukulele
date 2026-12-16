import { answer } from './dialog';
import { expect, test, type Page } from '@playwright/test';

// Checks for the song editor, on the "Departed" song.
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ukulele-data') ?? '{}').songs?.departed?.edited as string | undefined);

const openEditor = async (page: Page) => {
  await page.goto('./#/song/departed');
  await page.reload(); // a fresh page load, like opening the app
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit: Departed' })).toBeVisible();
};

// "In no [F7]flat top fancy shoes" is the 2nd line of Verse 1.
const flatLine = (page: Page) => page.locator('.edit-section').first().locator('.ed-line').nth(1);

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

test('move a chord with the arrows, save, and see it in the song', async ({ page }) => {
  await openEditor(page);
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  await page.getByRole('button', { name: 'Move chord right' }).click();
  await page.getByRole('button', { name: 'Move chord right' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  expect(await saved(page)).toContain('In no fl[F7]at top fancy shoes');
  await expect(page.getByText('Edited in the app')).toBeVisible();
});

test('tap a letter to move the picked chord there', async ({ page }) => {
  await openEditor(page);
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  await flatLine(page).locator('[data-pos="0"] .ed-letter').click();
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await saved(page)).toContain('[F7]In no flat top');
});

test('drag a chord to another letter', async ({ page }) => {
  await openEditor(page);
  const chord = flatLine(page).getByRole('button', { name: 'Chord F7' });
  const from = (await chord.boundingBox())!;
  const to = (await flatLine(page).locator('[data-pos="12"] .ed-letter').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 2, { steps: 8 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await saved(page)).toContain('In no flat t[F7]op fancy');
});

test('add, change and delete chords; undo and redo', async ({ page }) => {
  await openEditor(page);
  // Add G7 above the "f" of "fancy".
  await flatLine(page).locator('[data-pos="15"] .ed-letter').click();
  const picker = page.getByRole('dialog', { name: 'Add a chord' });
  await picker.getByRole('searchbox', { name: 'Chord name' }).fill('G7');
  await expect(picker.locator('.chord-diagram')).toBeVisible();
  await picker.getByRole('button', { name: 'Use G7' }).click();
  await expect(flatLine(page).getByRole('button', { name: 'Chord G7' })).toBeVisible();

  // Change it to Dm with the root and type buttons.
  await page.getByRole('button', { name: 'Change' }).click();
  const change = page.getByRole('dialog', { name: 'Change chord' });
  await change.getByRole('group', { name: 'Root note' }).getByRole('button', { name: 'D', exact: true }).click();
  await change.getByRole('group', { name: 'Chord type' }).getByRole('button', { name: 'minor', exact: true }).click();
  await change.getByRole('button', { name: 'Use Dm' }).click();
  await expect(flatLine(page).getByRole('button', { name: 'Chord Dm' })).toBeVisible();

  // Delete F7, then undo twice (F7 back, Dm back to G7) and redo once.
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  await page.getByRole('button', { name: 'Delete chord' }).click();
  await expect(flatLine(page).getByRole('button', { name: 'Chord F7' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.keyboard.press('Control+z');
  await expect(flatLine(page).getByRole('button', { name: 'Chord G7' })).toBeVisible();
  await expect(flatLine(page).getByRole('button', { name: 'Chord F7' })).toBeVisible();
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await saved(page)).toContain('In no [F7]flat top [Dm]fancy shoes');
});

test('copy chords from one verse to another', async ({ page }) => {
  await openEditor(page);
  // Make Verse 2 different first, so copying has something to do.
  const verse2 = page.locator('.edit-section').nth(1);
  await verse2.locator('.ed-line').nth(1).getByRole('button', { name: 'Chord F7' }).click();
  await page.getByRole('button', { name: 'Delete chord' }).click();
  await page.getByRole('combobox', { name: 'Copy chords into Verse 2' }).selectOption({ label: 'Verse 1' });
  await answer(page, true);
  await page.getByRole('button', { name: 'Save' }).click();
  // "In no [F7]flat" → "On no [F7]fine": same word, same letter.
  expect(await saved(page)).toContain('On no [F7]fine brand fancy clothes');
});

test('add a chord-only line', async ({ page }) => {
  await openEditor(page);
  const chorus = page.getByRole('region', { name: 'Chorus' }).first();
  await chorus.getByRole('button', { name: 'Chord line' }).click();
  await page.getByRole('dialog', { name: 'Add a chord' }).getByRole('group', { name: 'Chords in this song' }).getByRole('button', { name: 'Dm', exact: true }).click();
  await page.getByRole('button', { name: 'Use Dm' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await chorus.getByRole('button', { name: 'Add a chord to this line' }).click();
  await page.getByRole('searchbox', { name: 'Chord name' }).fill('E7');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await saved(page)).toMatch(/\[Dm\] \[E7\]\n\{end_of_chorus\}/);
});

test('change song details, then restore the original', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Song details' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Departed (my version)');
  await page.getByRole('spinbutton', { name: 'Capo (fret)' }).fill('2');
  await page.getByRole('combobox', { name: 'Difficulty' }).selectOption('3');
  await page.getByRole('textbox', { name: 'Tags' }).fill('folk, dark, campfire');
  await page.getByRole('combobox', { name: 'Language' }).selectOption({ label: 'Other…' });
  await page.getByRole('textbox', { name: 'Language code' }).fill('haw');
  await expect(page.locator('.language-other')).toContainText('Hawaiian');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Departed (my version)' })).toBeVisible();
  await expect(page.locator('.song-facts')).toContainText('Capo 2');
  const text = (await saved(page))!;
  expect(text).toContain('{language: haw}');
  expect(text).toContain('{tags: folk, dark, campfire}');

  await page.goto('./#/library');
  await expect(page.getByText('Departed (my version)')).toBeVisible();

  await page.goto('./#/song/departed/edit');
  await page.getByRole('button', { name: 'Restore original' }).click();
  await answer(page, true);
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  expect(await saved(page)).toBeUndefined();
  await expect(page.getByText('Edited in the app')).toHaveCount(0);
});

test('leaving with unsaved changes asks first', async ({ page }) => {
  await openEditor(page);
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  await page.getByRole('button', { name: 'Delete chord' }).click();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await answer(page, false);
  await expect(page.getByRole('heading', { name: 'Edit: Departed' })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Library' }).click();
  await answer(page, false);
  await expect(page.getByRole('heading', { name: 'Edit: Departed' })).toBeVisible();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await answer(page, true);
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  expect(await saved(page)).toBeUndefined();
});

test('the Back button and swipe-back ask before losing changes', async ({ page }) => {
  await openEditor(page);
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  await page.getByRole('button', { name: 'Delete chord' }).click();

  await page.evaluate(() => history.back());
  await answer(page, false);
  await expect(page.getByRole('heading', { name: 'Edit: Departed' })).toBeVisible();
  await expect(flatLine(page).getByRole('button', { name: 'Chord F7' })).toHaveCount(0); // change still there

  await page.evaluate(() => history.back());
  await answer(page, true);
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
});

test('no question when nothing changed, or after saving', async ({ page }) => {
  let asked = 0;
  page.on('dialog', (d) => {
    asked++;
    void d.dismiss();
  });
  await openEditor(page);
  await page.evaluate(() => history.back());
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  await page.getByRole('link', { name: 'Edit' }).click();
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  await page.getByRole('button', { name: 'Delete chord' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  expect(asked).toBe(0);
  await expect(page.locator('.dialog')).toHaveCount(0);
});

test('the editor shows the original key even when the song is transposed', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Transpose up a half-step' }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByText('original key')).toBeVisible();
  await expect(flatLine(page).getByRole('button', { name: 'Chord F7' })).toBeVisible();
});

test('the editor fits the screen', async ({ page }) => {
  await openEditor(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('notes are saved for each song', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByRole('textbox', { name: 'My notes' }).fill('Slow down in the last line.');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'My notes' })).toHaveValue('Slow down in the last line.');
  await page.goto('./#/song/the-man-with-the-skeleton-arms');
  await expect(page.getByRole('textbox', { name: 'My notes' })).toHaveValue('');
});

test('the zoomed line places a chord on an exact letter', async ({ page }) => {
  await openEditor(page);
  await flatLine(page).getByRole('button', { name: 'Chord F7' }).click();
  const strip = page.getByRole('group', { name: 'Tap a letter to put the chord there' });
  await expect(strip.getByRole('button', { name: 'Put F7 on "f" (letter 7)' })).toHaveAttribute('aria-pressed', 'true');
  await strip.getByRole('button', { name: 'Put F7 on "t" (letter 10)' }).click();
  // The chord stays picked, so it can be placed again.
  await expect(strip.getByRole('button', { name: 'Put F7 on "t" (letter 10)' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await saved(page)).toContain('In no fla[F7]t top');
});

test('chords close together never overlap', async ({ page }) => {
  await openEditor(page);
  // Pile chords onto neighbouring letters of one line.
  for (const pos of [1, 2, 3]) {
    await flatLine(page).locator(`[data-pos="${pos}"] .ed-letter`).click();
    await page.getByRole('searchbox', { name: 'Chord name' }).fill(['Cmaj7', 'Am/C#', 'Dsus4'][pos - 1]);
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Done' }).click();
  }
  const boxes = await flatLine(page).locator('.ed-chord').evaluateAll((els) =>
    els.map((e) => e.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right, top: r.top })),
  );
  boxes.sort((a, b) => a.left - b.left);
  for (let i = 1; i < boxes.length; i++) {
    if (boxes[i].top === boxes[i - 1].top) expect(boxes[i].left).toBeGreaterThanOrEqual(boxes[i - 1].right - 0.5);
  }
});

test('paste the whole song again, keeping its details', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Paste again' }).click();
  await page.getByLabel('Paste the song here').fill(`[Verse 1]
Am          G
Brand new words here
F           E7
And a second line`);
  await expect(page.locator('.preview-title')).toContainText('Departed · Bridge City Sinners');
  await page.getByRole('button', { name: 'Use this version' }).click();
  await expect(page.getByRole('tab', { name: 'Chords' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Departed' })).toBeVisible();
  const text = (await saved(page))!;
  expect(text).toContain('[Am]Brand new wo[G]rds here');
  expect(text).toContain('{key: Am}'); // details kept
  expect(text).not.toContain('motherfuckers');
});

test('fill in the song, change a word, use it', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Paste again' }).click();
  await page.getByRole('button', { name: 'Fill in this song' }).click();
  const box = page.getByLabel('Paste the song here');
  const filled = await box.inputValue();
  expect(filled.startsWith('Departed\nBridge City Sinners\n')).toBe(true);
  await box.fill(filled.replace('fancy shoes', 'fancy boots'));
  await page.getByRole('button', { name: 'Use this version' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  const text = (await saved(page))!;
  expect(text).toContain('fancy boots');
  expect(text).toContain('[F7]flat top fancy boots');
  expect(text).toContain('Play those [Am]goddamn [Am/B]Saint James [Am/C]blues');
});
