import { expect, test } from '@playwright/test';
import { button, findVisitor, goOn, inspectAll, playTo, right, seedRound, start, visitorNumber, visitors } from './play';

const KEY = 'security-awareness-progress';

test('explains every mistake kindly and offers another look', async ({ page }) => {
  await start(page);
  for (const [index, visitor] of visitors.entries()) {
    await visitorNumber(page, index + 1);
    const scam = visitor.truth === 'scam';
    await button(page, scam ? /Trust it/ : /Dodge it/).click();
    const feedback = page.locator('.feedback');
    await expect(feedback).toContainText(visitor.explanation);
    for (const clue of visitor.clues) await expect(feedback).toContainText(clue);
    await expect(feedback).not.toContainText(/wrong|failed|victim/i);
    await button(page, /Look again/).click();
    await button(page, right(visitor)).click();
    await expect(feedback).toContainText(visitor.explanation);
    await goOn(page);
  }
  await expect(page.locator('.line-up li')).toHaveCount(
    visitors.filter((visitor) => visitor.truth === 'scam').length,
  );
});

test('a correct choice offers no retry, only the way on', async ({ page }) => {
  await start(page);
  await button(page, right(visitors[0]!)).click();
  const feedback = page.locator('.feedback');
  await expect(feedback.locator('.panel.good')).toBeVisible();
  await expect(button(page, /Try another choice|Look again/)).toHaveCount(0);
  await expect(button(page, /Next visitor/)).toBeVisible();
});

test('nothing in a message opens, navigates or leaves the game', async ({ page, context, baseURL }) => {
  const outside: string[] = [];
  context.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(baseURL!) && !url.startsWith('data:')) outside.push(url);
  });
  await start(page);
  for (const [index, visitor] of visitors.entries()) {
    await visitorNumber(page, index + 1);
    await inspectAll(page);
    for (const spot of visitor.spots) await expect(page.locator('.message-area')).toContainText(spot.note);
    await expect(page.locator('main a')).toHaveCount(0);
    await button(page, right(visitor)).click();
    await goOn(page);
  }
  await expect(page.locator('.result')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
  expect(context.pages()).toHaveLength(1);
  expect(outside).toEqual([]);
});

test('checking first shows every result, then returns to the choice', async ({ page }) => {
  await start(page);
  for (const [index, visitor] of visitors.entries()) {
    await visitorNumber(page, index + 1);
    await button(page, /Check first/).click();
    for (const check of visitor.checks ?? []) {
      await button(page, check.label).click();
      await expect(page.locator('.checking')).toContainText(check.result);
    }
    if (visitor.checks) await button(page, /Back to my choice/).click();
    else await expect(page.locator('.decision')).toContainText(visitor.reactions['check-first']);
    await button(page, right(visitor)).click();
    await goOn(page);
  }
});

test('reloading mid-mission resumes at the same visitor', async ({ page }) => {
  await start(page);
  await playTo(page, 4);
  await page.reload();
  await button(page, 'Keep playing').click();
  await visitorNumber(page, 4);
});

test('help opens from every screen and returns to the same place', async ({ page }) => {
  const help = async () => {
    await button(page, 'Get real help').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Get real help' })).toBeVisible();
    await expect(page.locator('a[href^="tel:"]').first()).toBeVisible();
    await button(page, 'Close help').first().click();
  };
  // A visitor with ways to check, whichever round has one.
  const { round, list, number } = findVisitor((visitor) => Boolean(visitor.checks));
  await seedRound(page, round);
  await page.goto('/');
  await help();
  await button(page, 'Play').click();
  await playTo(page, number, 1, list);
  await help();
  await visitorNumber(page, number);
  await button(page, /Check first/).click();
  await help();
  await expect(page.locator('.checking')).toBeVisible();
  await button(page, /Back to my choice/).click();
  await button(page, /Dodge it/).click();
  await help();
  await expect(page.locator('.feedback')).toBeVisible();
  await goOn(page);
  await playTo(page, undefined, number + 1, list);
  await help();
  await button(page, 'See my character').click();
  await help();
  await expect(page.getByRole('heading', { name: 'Your character' })).toBeVisible();
  await button(page, 'Done').click();
  await button(page, 'Play').click();
  await help();
  await expect(page.locator('.story')).toBeVisible();
});

test('the story, the reward and a replay: earned once, still worn after a reload', async ({ page }) => {
  await start(page);
  await playTo(page);
  await button(page, 'Play the next mission').click();
  for (let step = 0; step < 3; step++) {
    await page.locator('.story .wide').last().click();
    await expect(page.locator('.story .care')).toBeVisible();
    await button(page, /Try another choice/).click();
    await page.locator('.story .wide').first().click();
    await expect(page.locator('.story .good')).toBeVisible();
    await button(page, /Carry on/).click();
  }
  await button(page, 'See my character').click();
  await page.getByRole('checkbox', { name: 'Street lantern' }).check();
  await button(page, 'Done').click();

  await button(page, 'Play').click();
  await playTo(page);
  await button(page, 'Finish').click();
  // A second copy of the reward would make the record invalid, and saving would stop.
  await expect(page.getByRole('status')).toBeEmpty();
  await page.reload();
  await button(page, 'My character').click();
  await expect(page.getByRole('checkbox', { name: 'Street lantern' })).toBeChecked();
  const saved = await page.evaluate((key) => localStorage.getItem(key) ?? '', KEY);
  expect(saved.match(/"earnedOn"/g)).toHaveLength(1);
});

test('damaged saved data is kept, explained, and does not stop play', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((key) => localStorage.setItem(key, '{bad json'), KEY);
  await page.reload();
  await expect(page.getByRole('status')).toContainText(/could not read your saved game/i);
  await button(page, 'Play').click();
  await playTo(page, 2);
  expect(await page.evaluate(() => Object.values({ ...localStorage }))).toContain('{bad json');
});

test('blocked storage is explained and does not stop play', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText(/cannot be saved/i);
  await button(page, 'Play').click();
  await playTo(page);
});

test('the open mission can be finished offline', async ({ page, context }) => {
  await start(page);
  await context.setOffline(true);
  await playTo(page);
});
