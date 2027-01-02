import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { button, goOn, playTo, start, visitorNumber, visitors, wrong } from './play';

test('the result shows this play-through\'s score, and "show my progress" reveals device-only totals', async ({
  page,
}) => {
  await start(page);
  await playTo(page); // every visitor judged correctly → each one a spot-on

  // The score for this play-through sits on the result.
  await expect(
    page.getByText(`You got ${visitors.length} of ${visitors.length} right this time.`),
  ).toBeVisible();

  // Lifetime totals are opt-in, shown on the character screen, and never leave the device.
  await button(page, 'See my character').click();
  await button(page, 'Show my progress').click();
  const progress = page.locator('.avatar-progress');
  await expect(progress).toContainText('Missions finished: 1');
  await expect(progress).toContainText(`Messages you got right: ${visitors.length}`);
  await expect(progress).toContainText('The game does not send it anywhere');
});

test('the spot-on count survives stopping, reloading, and resuming', async ({ page }) => {
  await start(page);
  const half = Math.ceil(visitors.length / 2) + 1;
  await playTo(page, half); // answer about half correctly, stopping with the next one at the door
  await button(page, 'Stop for now').click();
  await page.reload(); // the saved running count must survive a reload (through the real store)
  await button(page, 'Keep playing').click();
  await playTo(page, undefined, half); // finish the rest correctly → all correct across the break

  // Without the saved running count only the second half would show; the whole play-through must count.
  await expect(
    page.getByText(`You got ${visitors.length} of ${visitors.length} right this time.`),
  ).toBeVisible();
  await button(page, 'See my character').click();
  await button(page, 'Show my progress').click();
  await expect(page.locator('.avatar-progress')).toContainText(
    `Messages you got right: ${visitors.length}`,
  );
});

test('a zero-score run is met with encouragement, not a bare "0 of N"', async ({ page }) => {
  await start(page);
  for (let n = 1; n <= visitors.length; n++) {
    await visitorNumber(page, n);
    await button(page, wrong(visitors[n - 1]!)).click(); // the wrong call on every visitor
    await goOn(page);
  }
  await expect(page.locator('.result')).toBeVisible();

  // The score line stays, but at zero it encourages rather than reading "0 of N".
  await expect(page.locator('.result .score')).toHaveText('Everyone starts somewhere — have another go!');
  await expect(page.getByText(/You got .* right this time/)).toHaveCount(0);

  // The zero-score result must itself be clean (Codex R2 asked for a full scan of this state).
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((item) => `${item.id}: ${item.nodes[0]?.html}`)).toEqual([]);
});
