import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Mission } from '../../app/src/contracts/content';
import { button, playTo, start } from './play';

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

test('the recap stays off the "I clicked it" recovery ending', async ({ page }) => {
  await start(page);
  await playTo(page); // finish spot-the-scam → the first result, where the recap belongs
  const primary = page.locator('.actions .primary');
  await expect(page.locator('.result .recap')).toBeVisible();

  await primary.click(); // on into the recovery mission
  const recovery = JSON.parse(
    readFileSync('content/missions/i-clicked-it/en-AU.json', 'utf8'),
  ) as Mission;
  for (const step of recovery.steps) {
    if (step.type !== 'story') continue;
    await button(page, step.choices.find((choice) => choice.helpful)!.label).click();
    await primary.click();
  }

  // This mission is about recovering after a tap, so "Don't tap links…" would
  // read as a telling-off and the appointment line does not fit. Keep it away.
  await expect(page.locator('.result')).toBeVisible();
  await expect(page.locator('.result .recap')).toHaveCount(0);
});
