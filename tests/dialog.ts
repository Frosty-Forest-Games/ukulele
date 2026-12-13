import { expect, type Page } from '@playwright/test';

/** Answers the app's own question box: the main button (yes) or Cancel (no). Types `text` first if given. */
export async function answer(page: Page, yes: boolean, text?: string, contains?: string) {
  const box = page.locator('.dialog');
  await expect(box).toBeVisible();
  if (contains) await expect(box).toContainText(contains);
  if (text !== undefined) await box.locator('input').fill(text);
  await (yes ? box.locator('.dialog-ok') : box.getByRole('button', { name: 'Cancel' })).click();
  await expect(box).toHaveCount(0);
}
