import { expect, test } from '@playwright/test';

test('auto-scroll can loop one section', async ({ page }) => {
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Scroll', exact: true }).click();
  const select = page.getByRole('combobox', { name: 'Loop a section' });
  const options = await select.locator('option').allTextContents();
  expect(options[0]).toBe('Loop off');
  expect(options.length).toBeGreaterThan(2);
  await select.selectOption({ index: 2 });
  const looped = page.locator('.sheet-section.looping');
  await expect(looped).toHaveCount(1);
  await page.getByRole('slider', { name: 'Scroll speed' }).fill('20');

  // Over a few loops the section always stays on the screen, and the page goes back up.
  let sawJumpBack = false;
  let prev = await page.evaluate(() => window.scrollY);
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    const box = await looped.boundingBox();
    const vh = page.viewportSize()!.height;
    expect(box!.y + box!.height).toBeGreaterThan(0);
    expect(box!.y).toBeLessThan(vh);
    const y = await page.evaluate(() => window.scrollY);
    if (y < prev - 5) sawJumpBack = true;
    prev = y;
  }
  expect(sawJumpBack).toBe(true);
  await expect(page.getByRole('button', { name: 'Pause scrolling' })).toBeVisible();

  await page.getByRole('button', { name: 'Turn off auto-scroll' }).click();
  await expect(looped).toHaveCount(0);
});
