import { expect, test } from '@playwright/test';

// D1 honesty for the playtest: the Korean and Chinese practice messages are still
// modelled on overseas scams, so ko/zh testers get a short note saying so. The
// English examples are already Australian, so English shows no such note.
test('ko and zh players get an honest note about overseas examples; English does not', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.welcome .practice-note')).toHaveCount(0); // English: none

  await page.getByRole('button', { name: '한국어' }).click();
  await expect(page.locator('.welcome .practice-note')).toBeVisible();

  await page.getByRole('button', { name: '简体中文' }).click();
  await expect(page.locator('.welcome .practice-note')).toBeVisible();

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('.welcome .practice-note')).toHaveCount(0);
});
