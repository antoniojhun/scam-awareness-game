import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import type { Mission, PracticeMessage } from '../../app/src/contracts/content';
import { roundOf } from '../../app/src/engine/round';

const mission = JSON.parse(
  readFileSync('content/missions/spot-the-scam/en-AU.json', 'utf8'),
) as Mission;
export const roundVisitors = (round: number): PracticeMessage[] =>
  roundOf(mission, round).steps.flatMap((step) => (step.type === 'message' ? [step.message] : []));
/** The visitors a new player meets. */
export const visitors = roundVisitors(0);

/** The first round with a visitor that fits, and that visitor's number in it, from `from` up. */
export function findVisitor(fits: (visitor: PracticeMessage) => boolean, from = 1) {
  for (let round = 0; round < mission.steps.length; round++) {
    const list = roundVisitors(round);
    const index = list.findIndex((visitor, i) => i >= from - 1 && fits(visitor));
    if (index >= 0) return { round, list, number: index + 1, visitor: list[index]! };
  }
  throw new Error('No round has a visitor like that.');
}

/** Puts a new player, about to play `round`, on the device. Call before the page opens. */
export async function seedRound(page: Page, round: number) {
  const profile = {
    id: '3f0e7f0c-6a53-4d0c-9a53-0e6b0f3a2b11',
    nicknameId: 'quick-wombat',
    locale: 'en-AU',
    path: 'standard',
    avatar: { wornRewardIds: [] },
    createdOn: '2026-01-01',
    missions: [
      { missionId: mission.id, missionVersion: mission.version, state: 'new', resumeStepId: null, completedOn: null, round },
    ],
    rewards: [],
  };
  const record = JSON.stringify({ schemaVersion: 1, activeProfileId: profile.id, profiles: [profile] });
  await page.addInitScript((saved) => {
    // Only the first time, so a reload keeps what was played.
    if (!localStorage.getItem('security-awareness-progress')) {
      localStorage.setItem('security-awareness-progress', saved);
    }
  }, record);
}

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
export async function playTo(page: Page, until = visitors.length + 1, from = 1, list = visitors) {
  for (let n = from; n < until; n++) {
    await visitorNumber(page, n);
    await button(page, right(list[n - 1]!)).click();
    await goOn(page);
  }
  if (until > list.length) await expect(page.locator('.result')).toBeVisible();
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
