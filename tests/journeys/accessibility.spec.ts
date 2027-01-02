import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { button, findVisitor, goOn, inspectAll, playTo, right, seedRound, start, tabTo, visitorNumber, visitors } from './play';

async function scan(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((item) => `${item.id}: ${item.nodes[0]?.html}`)).toEqual([]);
}

/** A visitor with ways to check, after at least one other. */
const checked = findVisitor((visitor) => Boolean(visitor.checks), 2);

/** Runs `look` on each kind of screen. */
async function everyScreen(page: Page, look: () => Promise<void>) {
  const { list, number } = checked;
  await look();
  await button(page, 'Play').click();
  await playTo(page, number - 1, 1, list);
  await inspectAll(page);
  await look();
  await button(page, /Dodge it/).click();
  await look();
  await goOn(page);
  await button(page, /Check first/).click();
  for (const check of checked.visitor.checks ?? []) await button(page, check.label).click();
  await look();
  await button(page, /Back to my choice/).click();
  await button(page, /Trust it/).click();
  await look();
  await button(page, 'Get real help').click();
  await look();
  await button(page, 'Close help').first().click();
  await goOn(page);
  await playTo(page, undefined, number + 1, list);
  await look();
  await button(page, 'See my character').click();
  await button(page, 'Show my progress').click();
  await look();
  await button(page, 'Done').click();
  await button(page, 'Play').click();
  await look();
  await page.locator('.story .wide').last().click();
  await look();
}

test('axe finds no problems on any screen', async ({ page }) => {
  // Colours are measured part-way through a fade otherwise.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedRound(page, checked.round);
  await page.goto('/');
  await everyScreen(page, () => scan(page));
});

test('every screen fits 320px at 200% text, with targets of at least 44px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await seedRound(page, checked.round);
  await page.goto('/');
  await page.addStyleTag({ content: ':root { font-size: 225% !important; }' });
  await everyScreen(page, async () => {
    const problems = await page.evaluate(() => {
      const found: string[] = [];
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth) found.push('sideways scroll');
      for (const element of document.querySelectorAll<HTMLElement>('button, [role="button"], main a, label')) {
        const box = element.getBoundingClientRect();
        const name = element.textContent?.trim().slice(0, 40);
        if (box.height < 44 || box.width < 44) found.push(`small: ${name}`);
        if (box.left < 0 || box.right > window.innerWidth + 1) found.push(`cut off: ${name}`);
      }
      return found;
    });
    expect(problems).toEqual([]);
  });
});

test('the mission can be finished with the Tab and Enter keys alone', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, button(page, 'Play'));
  await page.keyboard.press('Enter');
  for (const [index, visitor] of visitors.entries()) {
    await visitorNumber(page, index + 1);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await tabTo(page, page.locator('.spot').first());
    await page.keyboard.press('Enter');
    await expect(page.locator('.spot-note')).toBeFocused();
    const words = page.locator(':is(.device, .notice) [role="button"]').first();
    await tabTo(page, words);
    await page.keyboard.press(index % 2 ? 'Enter' : 'Space');
    await expect(words).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.spot-note:focus')).toHaveCount(1);
    if (visitor.checks) {
      await tabTo(page, button(page, /Check first/));
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'How will you check?' })).toBeFocused();
      await tabTo(page, button(page, visitor.checks[0]!.label));
      await page.keyboard.press('Enter');
      await expect(page.locator('.check-result')).toBeFocused();
      await tabTo(page, button(page, /Back to my choice/));
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'What will you do?' })).toBeFocused();
    }
    await tabTo(page, button(page, right(visitor)));
    await page.keyboard.press('Enter');
    await expect(page.locator('.feedback h2')).toBeFocused();
    await tabTo(page, button(page, /Next visitor|Carry on/));
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.result')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('honours reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  const moving = () => page.evaluate(() => document.getAnimations().length);
  expect(await moving()).toBe(0);
  await button(page, /Trust it/).click();
  expect(await moving()).toBe(0);
});

test('nothing on the page gives the answer away before the choice', async ({ page }) => {
  await start(page);
  for (const [index, visitor] of visitors.entries()) {
    await visitorNumber(page, index + 1);
    const markup = await page.locator('main').innerHTML();
    expect(markup).not.toMatch(/scam|trickster|\bfox|magpie|raccoon|genuine|truth/i);
    await button(page, right(visitor)).click();
    await goOn(page);
  }
});
