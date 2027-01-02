import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Mission } from '../../app/src/contracts/content';
import { roundOf } from '../../app/src/engine/round';
import { goOn, playTo, start, visitors } from './play';

const load = (id: string, locale: string) =>
  JSON.parse(readFileSync(`content/missions/${id}/${locale}.json`, 'utf8')) as Mission;

async function expectTidy(page: Page) {
  const tidy = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(tidy, 'no sideways scrolling').toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

for (const [locale, name] of [['ko', '한국어'], ['zh-Hans', '简体中文']] as const) {
  test(`both missions can be finished in ${name}, with no English left over`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expectTidy(page);
    await page.locator('.welcome .primary').click();

    const primary = page.locator('.actions .primary');
    const noEnglish = async () => {
      const text = (await page.locator('main').innerText()).replace(/\S+\.example|\b(?:IDCARE|Scamwatch)\b/g, '');
      expect(text.match(/[A-Za-z]{4,}/g) ?? []).toEqual([]);
    };
    for (const [index, step] of roundOf(load('spot-the-scam', locale), 0).steps.entries()) {
      if (step.type !== 'message') continue;
      await expect(page.locator('.spot-sender')).toContainText(step.message.sender);
      await page.locator(':is(.device, .notice) [role="button"]').first().click();
      await expect(page.locator('.spot-note')).toBeVisible();
      await noEnglish();
      if (index === 0) await expectTidy(page);
      if (step.message.checks) {
        await page.locator('.choice').nth(2).click();
        await page.locator('.checking li > button').first().click();
        await expect(page.locator('.check-result')).toBeVisible();
        await noEnglish();
        await page.locator('.checking > .primary').click();
      }
      await page.locator('.choice').nth(step.message.truth === 'scam' ? 1 : 0).click();
      await expect(page.locator('.feedback .panel.good')).toBeVisible();
      await noEnglish();
      if (index === 0) await expectTidy(page);
      await primary.click();
    }
    await expect(page.locator('.result')).toBeVisible();
    await noEnglish();
    await expectTidy(page);
    await primary.click();
    for (const step of load('i-clicked-it', locale).steps) {
      if (step.type !== 'story') continue;
      await expect(page.getByText(step.situation)).toBeVisible();
      await page.getByRole('button', { name: step.choices.find((choice) => choice.helpful)!.label }).click();
      await noEnglish();
      await primary.click();
    }
    await expect(page.locator('.result')).toBeVisible();
    await page.locator('.app-bar button').last().click();
    await expect(page.getByRole('link', { name: '131 450' })).toBeVisible();
    await expectTidy(page);
  });
}

test('changing language keeps the player at the same visitor, and is remembered', async ({ page }) => {
  await start(page);
  await playTo(page, 3);
  await page.getByRole('button', { name: 'Stop for now' }).click();
  await page.getByRole('button', { name: '한국어' }).click();
  await page.reload();
  await page.getByRole('button', { name: '이어서 하기' }).click();
  await expect(page.getByText(`손님 ${visitors.length}명 중 3번째`)).toBeVisible();
  await page.getByRole('button', { name: '그만하기' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(page.getByText(`Visitor 3 of ${visitors.length}`)).toBeVisible();
  await page.getByRole('button', { name: /Dodge it/ }).click();
  await goOn(page);
});
