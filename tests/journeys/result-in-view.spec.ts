import { expect, test } from '@playwright/test';
import { button, goOn, right, start, visitorNumber, visitors } from './play';

test('the result appears where the player just tapped, even if the page cannot scroll itself', async ({ page }) => {
  test.skip(test.info().project.name === 'desktop', 'Side by side, the result is beside the message.');
  // Some phones and embedded pages ignore these, and the result was then out of sight.
  await page.addInitScript(() => {
    HTMLElement.prototype.focus = () => {};
    Element.prototype.scrollIntoView = () => {};
  });
  await start(page);
  for (const [index, visitor] of visitors.entries()) {
    await visitorNumber(page, index + 1);
    await button(page, right(visitor)).click();
    await expect(page.locator('.feedback h2')).toBeInViewport({ ratio: 1 });
    await goOn(page);
  }
});

test('the result and each new visitor are brought into view', async ({ page }) => {
  await start(page);
  for (const [index, visitor] of visitors.entries()) {
    await expect(page.getByText(`Visitor ${index + 1} of ${visitors.length}`)).toBeInViewport();
    await button(page, right(visitor)).click();
    await expect(page.locator('.feedback h2')).toBeInViewport({ ratio: 1 });
    await goOn(page);
  }
});
