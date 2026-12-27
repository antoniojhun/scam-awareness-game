import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import type { Mission, PracticeMessage } from '../../app/src/contracts/content';

const mission = JSON.parse(
  readFileSync('content/missions/spot-the-scam/en-AU.json', 'utf8'),
) as Mission;
export const visitors: PracticeMessage[] = mission.steps.flatMap((step) =>
  step.type === 'message' ? [step.message] : [],
);

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
export const visitorNumber = (page: Page, n: number) =>
  expect(page.getByText(`Visitor ${n} of ${visitors.length}`)).toBeVisible();
export const right = (visitor: PracticeMessage) => (visitor.truth === 'scam' ? /Dodge it/ : /Trust it/);
export const wrong = (visitor: PracticeMessage) => (visitor.truth === 'scam' ? /Trust it/ : /Dodge it/);

export async function start(page: Page) {
  await page.goto('/');
  await button(page, 'Play').click();
  await visitorNumber(page, 1);
}

export async function inspectAll(page: Page) {
  const unseen = page.locator('.spot[aria-expanded="false"], .object[aria-expanded="false"]');
  for (let left = await unseen.count(); left > 0; left--) {
    await unseen.first().click();
    await expect(unseen).toHaveCount(left - 1);
  }
}

export const goOn = (page: Page) => button(page, /Next visitor|Carry on/).click();

/** Plays correctly from visitor `from` until visitor `until` is at the door, or to the summary. */
export async function playTo(page: Page, until = visitors.length + 1, from = 1) {
  for (let n = from; n < until; n++) {
    await visitorNumber(page, n);
    await button(page, right(visitors[n - 1]!)).click();
    await goOn(page);
  }
  if (until > visitors.length) await expect(page.locator('.result')).toBeVisible();
  else await visitorNumber(page, until);
}

/** Moves with the Tab key only, as a keyboard player must. */
export async function tabTo(page: Page, target: Locator) {
  // On a Mac, Safari's Tab key skips buttons unless Option is held.
  const safari = page.context().browser()?.browserType().name() === 'webkit';
  for (let presses = 0; presses < 40; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press(safari ? 'Alt+Tab' : 'Tab');
  }
  throw new Error('Could not reach the control with the Tab key.');
}
