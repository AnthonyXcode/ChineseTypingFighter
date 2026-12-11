import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { openHome, trackErrors } from './helpers';

interface Tok {
  s: string;
  t: string;
  py?: string;
  jp?: string;
}
const file = fileURLToPath(new URL('../../public/data/paragraphs.json', import.meta.url));
const PARAS = (JSON.parse(readFileSync(file, 'utf8')) as { paragraphs: { id: string; tokens: Tok[] }[] }).paragraphs;

test('paragraph drill: hints fade in over time, space/Enter confirm each char, result + history', async ({ page }) => {
  const errs = trackErrors(page);
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z').getTime() });
  await openHome(page);
  await page.getByRole('button', { name: /段落測試/ }).click();
  await page.getByRole('button', { name: '開始', exact: true }).click();

  const passage = page.locator('.pg-passage');
  await expect(passage).toBeVisible();
  const shown = (await passage.locator('.pg-han').allInnerTexts()).join('');
  const para = PARAS.find((p) => p.tokens.map((t) => t.t).join('') === shown);
  expect(para, 'passage on screen comes from paragraphs.json').toBeTruthy();
  const han = para!.tokens.filter((t) => t.py);
  expect(han.length).toBeGreaterThanOrEqual(50);
  expect(han.length).toBeLessThanOrEqual(100);

  const input = page.getByRole('textbox');
  await expect(input).toBeFocused();
  const cur = page.locator('.pg-cur');
  await expect(cur.locator('.pg-hint')).toHaveCount(0);
  // default pace 中: a new hint level every 3 s
  await page.clock.runFor(3200);
  await expect(cur.locator('.pg-hint')).toHaveText(/_$/);
  await page.clock.runFor(3000);
  await expect(cur.locator('.pg-hint')).not.toHaveText(/_$/);
  await page.clock.runFor(3000);
  await expect(cur.locator('.pg-hint .roman')).toBeVisible();

  // 1st char: right (with full hint) via space; 2nd: wrong via Enter; rest right
  for (let i = 0; i < han.length; i++) {
    const ans = i === 1 ? 'qqq1' : han[i].py!;
    await input.fill(ans);
    await input.press(i % 2 ? 'Enter' : ' ');
  }

  await expect(page.locator('.result-head')).toBeVisible();
  await expect(page.locator('.pg-review .pg-bad')).toHaveCount(1);
  await expect(page.locator('.pg-review .pg-hinted')).toHaveCount(1);
  await expect(page.locator('.pg-wrong-list li')).toHaveCount(1);
  await expect(page.locator('.pg-wrong-list code.given')).toHaveText('qqq1');
  await expect(page.locator('.stats')).toContainText(`${Math.round(((han.length - 1) / han.length) * 100)}%`);

  await page.getByRole('button', { name: '返回', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: '歷史成績' })).toBeVisible();
  await expect(page.locator('.table tbody tr')).toHaveCount(1);
  expect(errs).toEqual([]);
});
