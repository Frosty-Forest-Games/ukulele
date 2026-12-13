import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

test('save a backup, clear the device, restore it', async ({ page }, info) => {
  // Make some changes: a favorite, a note, an added song.
  await page.goto('./#/song/departed');
  await page.getByRole('button', { name: 'Add to Favorites' }).click();
  await page.getByRole('textbox', { name: 'My notes' }).fill('Slow ending');
  await page.goto('./#/import');
  await page.getByRole('textbox', { name: 'Paste the song here' }).fill('My Song\nMe\n\nC     G\nLa la la la');
  await page.getByRole('button', { name: 'Save song' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My Song' })).toBeVisible();

  await page.goto('./#/more');
  await expect(page.getByTestId('backup-summary')).toContainText('1 added song, 1 favorite, 1 song with notes');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a backup' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^the-uke-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = test.info().outputPath(`backup-${info.project.name}.json`);
  await download.saveAs(path);
  await expect(page.getByRole('status')).toContainText('Backup saved');

  // A fresh device.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('backup-summary')).toContainText('settings only');

  page.once('dialog', (d) => {
    expect(d.message()).toContain('1 added song, 1 favorite, 1 song with notes');
    void d.accept();
  });
  await page.getByLabel('Backup file').setInputFiles(path);
  await expect(page.getByRole('status')).toContainText('Backup restored');
  await expect(page.getByTestId('backup-summary')).toContainText('1 added song, 1 favorite, 1 song with notes');

  await page.goto('./#/song/departed');
  await expect(page.getByRole('textbox', { name: 'My notes' })).toHaveValue('Slow ending');
  await expect(page.getByRole('button', { name: 'Remove from Favorites' })).toBeVisible();
  await page.goto('./#/song/my-song');
  await expect(page.getByRole('heading', { level: 1, name: 'My Song' })).toBeVisible();
});

test('a file that is not a backup is refused', async ({ page }) => {
  await page.goto('./#/more');
  await page.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByRole('status')).toHaveText('This file is not a backup from The Uke.');
});
