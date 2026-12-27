import { test } from '@playwright/test';
import { button, playTo, start, visitorNumber } from './play';

test('"Play again" restarts the finished mission and survives a reload', async ({ page }) => {
  await start(page);
  await playTo(page); // finish spot-the-scam → the result screen

  await button(page, 'Play again').click();
  await visitorNumber(page, 1); // straight back to the first visitor

  // The restart is saved like any progress, so a reload resumes it, not the summary.
  await page.reload();
  await button(page, 'Keep playing').click();
  await visitorNumber(page, 1);
});
