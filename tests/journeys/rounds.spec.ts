import { expect, test, type Page } from '@playwright/test';
import type { PracticeMessage } from '../../app/src/contracts/content';
import { button, goOn, playTo, right, roundVisitors, start, tabTo, visitorNumber, visitors } from './play';

const second = roundVisitors(1);
const atTheDoor = (page: Page, visitor: PracticeMessage) =>
  expect(page.locator('.spot-sender')).toContainText(visitor.sender);
const score = (page: Page, list: PracticeMessage[]) =>
  expect(page.getByText(`You got ${list.length} of ${list.length} right this time.`)).toBeVisible();

test('"Play again" brings the next round of visitors', async ({ page }) => {
  await start(page);
  await playTo(page);
  // The summary still shows the round just played, although the saved round has moved on.
  await expect(page.locator('.line-up li > span')).toContainText(
    visitors.filter((visitor) => visitor.trickster).map((visitor) => new RegExp(visitor.trickster!, 'i')),
  );
  await score(page, visitors);

  await button(page, 'Play again').click();
  for (const [index, visitor] of second.entries()) {
    await visitorNumber(page, index + 1);
    await atTheDoor(page, visitor);
    await button(page, right(visitor)).click();
    await goOn(page);
  }
  await score(page, second);
});

test('stopping and reloading part-way keeps the same round, place and score', async ({ page }) => {
  await start(page);
  await playTo(page);
  await button(page, 'Play again').click();
  await playTo(page, 4, 1, second);
  await button(page, 'Stop for now').click();
  await page.reload();
  await button(page, 'Keep playing').click();
  await visitorNumber(page, 4);
  await atTheDoor(page, second[3]!);
  await playTo(page, undefined, 4, second);
  await score(page, second);
});

test('sound can be turned off with the keyboard, and stays off after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await start(page);
  const sound = button(page, 'Sound');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await tabTo(page, sound);
  await page.keyboard.press('Enter');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');

  await page.reload();
  await button(page, 'Keep playing').click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await tabTo(page, sound);
  await page.keyboard.press('Space');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  // A choice with sound on plays without trouble.
  await button(page, right(visitors[0]!)).click();
  await expect(page.locator('.feedback')).toBeVisible();
  expect(errors).toEqual([]);
});
