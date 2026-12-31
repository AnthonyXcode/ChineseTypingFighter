import { expect, test, type Page } from '@playwright/test';
import { answerInput, back, openHome } from './helpers';

const at = (page: Page, path: string) => expect(page).toHaveURL(new RegExp(`:\\d+${path}$`));

test('each page has its own path and the browser back / forward buttons follow it', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /學習模式/ }).click();
  await at(page, '/learn');
  await page.getByRole('button', { name: /第二章/ }).click();
  await at(page, '/learn/2');
  await page.getByRole('button', { name: /第 1 課/ }).click();
  await at(page, '/learn/2/1');
  await expect(page.locator('.qpanel')).toBeVisible();

  await page.goBack();
  await at(page, '/learn/2');
  await expect(page.getByRole('heading', { name: '第二章' })).toBeVisible();
  await page.goBack();
  await at(page, '/learn');
  await page.goForward();
  await at(page, '/learn/2');
  await page.goBack();
  await page.goBack();
  await at(page, '/');
  await expect(page.getByRole('heading', { name: '拼音打字俠' })).toBeVisible();

  for (const [btn, path] of [
    [/設定/, '/settings'],
    [/排行榜/, '/leaderboard'],
    [/拼音表/, '/charts/pinyin'],
    [/測試模式/, '/test'],
    [/挑戰模式/, '/challenge'],
    [/段落測試/, '/paragraph'],
  ] as const) {
    await page.getByRole('button', { name: btn }).click();
    await at(page, path);
    await page.goBack();
    await at(page, '/');
  }
});

test('in-page 返回 does not leave the page just left behind it in history', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /挑戰模式/ }).click();
  await page.getByRole('button', { name: /設定/ }).waitFor({ state: 'detached' });
  await back(page);
  await at(page, '/');
  await page.getByRole('button', { name: /設定/ }).click();
  await at(page, '/settings');
  await page.goBack();
  await at(page, '/');
  await page.goForward();
  await at(page, '/settings'); // the 返回 above popped /challenge instead of stacking another home page
});

test('test and challenge runs: browser back returns to the setup / stage list', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /測試模式/ }).click();
  await page.getByRole('button', { name: '開始測試' }).click();
  await at(page, '/test/run');
  await expect(await answerInput(page)).toBeVisible();
  await page.goBack();
  await at(page, '/test');
  await expect(page.getByRole('button', { name: '開始測試' })).toBeVisible();

  await page.getByRole('button', { name: '開始測試' }).click();
  for (let i = 0; i < 10; i++) {
    const input = await answerInput(page);
    await input.fill('ma1');
    await input.press('Enter');
  }
  await at(page, '/test/result');
  await page.goBack(); // the finished run is replaced by its result
  await at(page, '/test');
  await page.goBack();
  await at(page, '/');

  await page.getByRole('button', { name: /挑戰模式/ }).click();
  await page.getByRole('button', { name: '第一章', exact: true }).click();
  await at(page, '/challenge/1');
  await page.goBack();
  await at(page, '/challenge');
  await expect(page.getByRole('button', { name: /無盡模式/ })).toBeVisible();
});

test('deep links and reload work; invalid or locked paths fall back to the nearest page', async ({ page }) => {
  await openHome(page);
  await page.goto('/learn/3/1');
  await expect(page.locator('.qpanel')).toBeVisible();
  await page.reload();
  await at(page, '/learn/3/1');
  await expect(page.locator('.qpanel')).toBeVisible();
  await back(page);
  await at(page, '/learn/3');

  for (const [from, to] of [
    ['/charts', '/charts/pinyin'],
    ['/charts/xx', '/charts/pinyin'],
    ['/learn/99', '/learn'],
    ['/learn/1/199', '/learn/1'],
    ['/test/run', '/test'],
    ['/paragraph/result', '/paragraph'],
    ['/challenge/9', '/challenge'],
    ['/nope', '/'],
  ]) {
    await page.goto(from);
    await at(page, to);
  }
});
