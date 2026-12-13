import { expect, test } from '@playwright/test';

test('chord change trainer: count a minute of changes, then beat it', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/practice?tab=trainer');
  await page.reload();
  await page.getByRole('group', { name: 'Good pairs to start with' }).getByRole('button', { name: 'G ↔ C' }).click();
  await expect(page.getByLabel('First chord')).toHaveValue('G');
  await expect(page.getByLabel('Second chord')).toHaveValue('C');
  await expect(page.locator('.trainer-chart > svg')).toHaveCount(2);

  await page.getByRole('button', { name: 'Start 1 minute' }).click();
  const tapper = page.getByRole('button', { name: /Tap for each clean change/ });
  for (let i = 0; i < 5; i++) await tapper.click();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('trainer-count')).toHaveText('6');
  await page.clock.fastForward('01:01');
  await expect(page.getByRole('status')).toContainText('6 clean changes in a minute');
  await expect(page.getByRole('status')).toContainText('First try saved');

  await page.getByRole('button', { name: 'Again' }).click();
  for (let i = 0; i < 8; i++) await tapper.click();
  await page.clock.fastForward('01:01');
  await expect(page.getByRole('status')).toContainText('New best! (was 6)');

  await page.getByRole('button', { name: 'Other chords' }).click();
  await expect(page.getByText('Best 8, last time 8')).toBeVisible();
  await expect(page.locator('.trainer-history li')).toContainText('best 8 · last 8');

  // Two minutes count in the practice log.
  await page.getByRole('tab', { name: 'Log' }).click();
  await expect(page.getByTestId('this-week')).toHaveText('2 min');
});

test('chord change trainer: unknown chords are caught', async ({ page }) => {
  await page.goto('./#/practice?tab=trainer');
  await page.getByLabel('Second chord').fill('Xyz');
  await expect(page.getByText("can't show a shape")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start 1 minute' })).toBeDisabled();
});
