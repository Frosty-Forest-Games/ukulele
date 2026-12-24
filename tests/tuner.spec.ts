import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

// The microphone hears an A string that is 15 cents flat.
const wav = fileURLToPath(new URL('./fixtures/tuner-a-15c-flat.wav', import.meta.url));
test.use({
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('the tuner hears a slightly flat A string', async ({ page }) => {
  await page.goto('./#/practice');
  await expect(page.getByRole('group', { name: 'Strings' }).getByRole('button')).toHaveCount(4);
  await page.getByRole('button', { name: 'Start tuner' }).click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A4', { timeout: 10000 });
  await expect(page.getByTestId('tuner-advice')).toContainText('Too low: tighten (tune up) to A4');
  // Once the first readings settle, the needle shows about −15 cents.
  const cents = async () => Number((await page.getByTestId('tuner-advice').textContent())?.match(/(-?\d+) cents/)?.[1] ?? NaN);
  await expect.poll(async () => Math.abs((await cents()) + 15), { timeout: 5000 }).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Stop tuner' }).click();
  await expect(page.getByTestId('tuner-note')).toHaveText('–');
});

test('a string picked by hand is used even when the note is far from it', async ({ page }) => {
  await page.goto('./#/practice');
  await page.getByRole('radio', { name: 'Tune the E4 string' }).click();
  await page.getByRole('button', { name: 'Start tuner' }).click();
  await expect(page.getByTestId('tuner-advice')).toContainText('Too high: loosen (tune down) to E4 (5 half-steps away)', { timeout: 10000 });
  await page.getByRole('radio', { name: 'Auto' }).click();
  await expect(page.getByTestId('tuner-advice')).toContainText('to A4');
});

test('metronome: start, tap tempo, beats per bar', async ({ page }) => {
  await page.goto('./#/practice?tab=metronome');
  await page.getByRole('button', { name: 'Start' }).click();
  // The beat light moves.
  const lit = () => page.locator('.beat-light.on').evaluate((el) => [...el.parentElement!.children].indexOf(el)).catch(() => -1);
  const seen = new Set<number>();
  await expect.poll(async () => (seen.add(await lit()), seen.size), { timeout: 8000 }).toBeGreaterThanOrEqual(3);
  await page.getByRole('button', { name: 'Stop' }).click();

  // Note when each tap really lands: a busy computer taps later than asked.
  await page.getByRole('button', { name: 'Tap' }).evaluate((el) => {
    const w = window as unknown as { tapTimes: number[] };
    w.tapTimes = [];
    el.addEventListener('click', () => w.tapTimes.push(performance.now()));
  });
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Tap' }).click();
    if (i < 3) await page.waitForTimeout(500);
  }
  const times = await page.evaluate(() => (window as unknown as { tapTimes: number[] }).tapTimes);
  expect(times).toHaveLength(4);
  const expected = 60000 / ((times[3] - times[0]) / 3);
  await expect
    .poll(async () => Math.abs(Number(await page.getByTestId('bpm').textContent()) - expected))
    .toBeLessThanOrEqual(3);

  await page.getByRole('combobox', { name: 'Beats per bar' }).selectOption('3');
  await expect(page.locator('.beat-light')).toHaveCount(3);
});

test('the song page metronome uses the song tempo and time', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => {
    localStorage.setItem('ukulele-data', JSON.stringify({ version: 1, songs: {}, settings: {}, userSongs: { 'cielito-lindo': t } }));
  }, readFileSync('tests/fixtures/songs/cielito-lindo.cho', 'utf8'));
  await page.reload();
  await page.goto('./#/song/cielito-lindo');
  await page.getByRole('button', { name: 'Metronome' }).click();
  await expect(page.getByTestId('bpm')).toHaveText('120');
  await expect(page.getByRole('combobox', { name: 'Beats per bar' })).toHaveValue('3');
});

test('a floating metronome control stays on screen while the song scrolls', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Metronome', exact: true }).click();
  const panel = page.getByRole('group', { name: 'Metronome', exact: true });
  await panel.getByRole('button', { name: 'Start' }).click();
  const floating = page.getByRole('group', { name: 'Metronome (floating)' });
  await expect(floating).toHaveCount(0); // controls still in view
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(floating).toBeInViewport();
  const before = Number(await floating.locator('strong').textContent());
  await floating.getByRole('button', { name: 'Faster' }).click();
  await expect(floating.locator('strong')).toHaveText(String(before + 1));
  await floating.getByRole('button', { name: 'Stop metronome' }).click();
  await expect(floating).toHaveCount(0);
});

test('metronome sound can be chosen in Settings', async ({ page }) => {
  await page.goto('./#/more');
  await page.getByRole('radio', { name: 'Wood block' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Wood block' })).toHaveAttribute('aria-checked', 'true');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ukulele-data')!).settings.metronomeSound);
  expect(saved).toBe('wood');
});

test('Start button, dial and all four pegs fit on one screen', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  // The space an iPhone leaves the app (below the clock, above the home bar).
  if (phone) await page.setViewportSize({ width: 393, height: 759 });
  await page.goto('./#/practice');
  const bottom = phone ? (await page.locator('nav.nav').boundingBox())!.y : page.viewportSize()!.height;
  await page.getByRole('button', { name: 'Start tuner' }).click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A4', { timeout: 10000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  for (const el of [page.getByRole('button', { name: 'Stop tuner' }), page.locator('.tuner-dial'), ...(await page.locator('.tuner-peg').all())]) {
    const b = (await el.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(bottom);
  }
});
