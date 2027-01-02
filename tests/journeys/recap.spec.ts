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

test('the result screen lists shared signs and offers help to anyone caught', async ({ page }) => {
  await start(page);
  await playTo(page);

  const flags = page.locator('.result .flags');
  await expect(flags.getByRole('heading', { name: 'Signs many scams share' })).toBeVisible();
  await expect(flags.locator('li')).toHaveCount(4);

  const caught = page.locator('.result .caught');
  await expect(caught.getByRole('heading', { name: 'If it happens to you' })).toBeVisible();
  await expect(caught.locator('ol > li')).toHaveCount(4);
  await expect(caught.locator('a')).toHaveCount(0);

  await button(page, 'See who can help').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Get real help' })).toBeVisible();
  await button(page, 'Close help').first().click();
  await expect(page.locator('.result .caught')).toBeVisible();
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
  await expect(page.locator('.result .flags')).toHaveCount(0);
  await expect(page.locator('.result .caught')).toHaveCount(0);
});
