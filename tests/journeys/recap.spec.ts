import { expect, test } from '@playwright/test';
import { playTo, start } from './play';

test('the result screen ends with a short recap of what to do', async ({ page }) => {
  await start(page); // open the game and play the first visitor
  await playTo(page); // play every visitor correctly; asserts the result is visible

  const recap = page.locator('.result .recap');
  await expect(recap).toBeVisible();

  // Brief, so it stays a send-off and not another quiz: a few quick reminders.
  const reminders = recap.locator('li');
  await expect(reminders).toHaveCount(3);

  // The three things tester C asked to be reminded of.
  await expect(recap.getByText(/link/i)).toBeVisible();
  await expect(recap.getByText(/check with the company/i)).toBeVisible();
  await expect(recap.getByText(/appointment/i)).toBeVisible();
});
