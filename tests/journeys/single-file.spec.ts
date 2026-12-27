import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { button, playTo } from './play';

test('the single-file build plays the whole mission offline', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await context.setOffline(true);

  await page.goto(pathToFileURL(resolve('game/index.html')).href);
  await button(page, 'Play').click();
  await playTo(page);

  // Script text leaking into the page appears beside the app's root element.
  const strayText = await page.evaluate(() =>
    [...document.body.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent?.trim() ?? '')
      .join(''),
  );
  expect(strayText).toBe('');
  expect(errors).toEqual([]);
});
