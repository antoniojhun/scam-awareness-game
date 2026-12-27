import { expect, test } from '@playwright/test';
import { button, playTo, start, visitors } from './play';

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
  await expect(progress).toContainText('Nothing is sent anywhere');
});
