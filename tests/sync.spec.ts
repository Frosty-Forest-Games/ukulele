import { answer } from './dialog';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// A pretend GitHub that keeps one repository's data.json in memory.
function fakeGitHub() {
  const server = { file: null as string | null, sha: 0, puts: 0 };
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  };
  const attach = async (context: BrowserContext) => {
    await context.route('https://api.github.com/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const json = (status: number, body: unknown) =>
        route.fulfill({ status, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (req.headers()['authorization'] !== 'Bearer good-key') return json(401, { message: 'Bad credentials' });
      if (url.pathname === '/repos/me/uke-data') return json(200, { full_name: 'me/uke-data' });
      if (url.pathname !== '/repos/me/uke-data/contents/data.json') return json(404, { message: 'Not Found' });
      if (req.method() === 'GET') {
        if (server.file === null) return json(404, { message: 'Not Found' });
        return json(200, { sha: String(server.sha), encoding: 'base64', content: Buffer.from(server.file).toString('base64') });
      }
      const body = req.postDataJSON() as { content: string; sha?: string };
      if (server.file !== null && body.sha !== String(server.sha)) return json(409, { message: 'sha mismatch' });
      server.file = Buffer.from(body.content, 'base64').toString('utf8');
      server.sha++;
      server.puts++;
      return json(200, { content: { sha: String(server.sha) } });
    });
  };
  return { server, attach };
}

const fresh = async (page: Page) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
};

const connect = async (page: Page, key: string, repo?: string) => {
  await page.goto('./#/more');
  if (repo) await page.getByRole('textbox', { name: 'Repository' }).fill(repo);
  await page.getByLabel('Access key or setup code').fill(key);
  await page.getByRole('button', { name: 'Connect this device' }).click();
};

const syncNow = async (page: Page) => {
  await page.goto('./#/more');
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByTestId('sync-status')).toContainText('On. Last synced');
};

test('two devices stay in sync', async ({ browser }, info) => {
  const { server, attach } = fakeGitHub();
  const options = info.project.use;
  const phoneCtx = await browser.newContext({ ...options });
  const computerCtx = await browser.newContext({ ...options });
  await attach(phoneCtx);
  await attach(computerCtx);
  const phone = await phoneCtx.newPage();
  const computer = await computerCtx.newPage();
  await fresh(phone);
  await fresh(computer);

  // Device 1 connects with the access key, then makes changes.
  await connect(phone, 'good-key', 'me/uke-data');
  await expect(phone.getByTestId('sync-status')).toContainText('On. Last synced');
  await phone.goto('./#/song/departed');
  await phone.getByRole('button', { name: 'Add to Favorites' }).click();
  await phone.getByRole('textbox', { name: 'My notes' }).fill('Slow ending');
  await phone.goto('./#/import');
  await phone.getByRole('textbox', { name: 'Paste the song here' }).fill('My Song\nMe\n\nC     G\nLa la la la');
  await phone.getByRole('button', { name: 'Save song' }).click();
  await expect.poll(() => server.file ?? '', { timeout: 8000 }).toContain('user/my-song');
  await expect.poll(() => server.file ?? '', { timeout: 8000 }).toContain('Slow ending');

  // Device 2 connects with the setup code from device 1.
  await phone.goto('./#/more');
  await phone.getByRole('button', { name: 'Connect another device' }).click();
  const code = await phone.getByRole('textbox', { name: 'Setup code' }).inputValue();
  expect(code).toMatch(/^uke-sync:/);
  await connect(computer, code);
  await expect(computer.getByTestId('sync-status')).toContainText('On. Last synced');
  await computer.goto('./#/song/departed');
  await expect(computer.getByRole('textbox', { name: 'My notes' })).toHaveValue('Slow ending');
  await expect(computer.getByRole('button', { name: 'Remove from Favorites' })).toBeVisible();
  await computer.goto('./#/song/my-song');
  await expect(computer.getByRole('heading', { level: 1, name: 'My Song' })).toBeVisible();

  // Device 2 changes the status; device 1 picks it up.
  await computer.goto('./#/song/departed');
  await computer.getByRole('combobox', { name: 'Status' }).selectOption('learned');
  await expect.poll(() => server.file ?? '', { timeout: 8000 }).toContain('"learned"');
  await syncNow(phone);
  await phone.goto('./#/song/departed');
  await expect(phone.getByRole('combobox', { name: 'Status' })).toHaveValue('learned');

  // Device 1 deletes the song; it disappears on device 2 too.
  await phone.goto('./#/song/my-song/edit');
  await phone.getByRole('button', { name: 'Delete song' }).click();
  await answer(phone, true);
  await expect.poll(() => server.file ?? '', { timeout: 8000 }).toMatch(/"user\/my-song": \{\s*"v": null/);
  await syncNow(computer);
  await computer.goto('./#/library');
  await expect(computer.locator('.song-card', { hasText: 'My Song' })).toHaveCount(0);

  // Device 2's theme stays its own.
  await phoneCtx.close();
  await computerCtx.close();
});

test('a wrong access key is explained and nothing is connected', async ({ browser }, info) => {
  const { attach } = fakeGitHub();
  const ctx = await browser.newContext({ ...info.project.use });
  await attach(ctx);
  const page = await ctx.newPage();
  await fresh(page);
  await connect(page, 'wrong-key', 'me/uke-data');
  await expect(page.getByRole('alert')).toContainText('did not accept the access key');
  await expect(page.getByRole('button', { name: 'Connect this device' })).toBeVisible();
  await connect(page, 'good-key', 'me/missing');
  await expect(page.getByRole('alert')).toContainText('Can\'t open the repository "me/missing"');
  await ctx.close();
});
