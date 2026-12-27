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

// The note sits above the Play button on the ko/zh welcome; on a narrow phone at large text it
// must keep its distance (R1 round 2 found it flush against Play with no bottom margin).
test('the overseas note keeps clear of the Play button on a narrow phone at large text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.getByRole('button', { name: '한국어' }).click();
  await page.addStyleTag({ content: ':root { font-size: 225% !important; }' });
  await expect(page.locator('.welcome .practice-note')).toBeVisible();

  const problems = await page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) found.push('sideways scroll');
    const note = document.querySelector('.welcome .practice-note');
    if (!note) return ['no note'];
    const noteBottom = note.getBoundingClientRect().bottom;
    let nearestTop = Infinity;
    for (const control of document.querySelectorAll('.welcome button')) {
      const top = control.getBoundingClientRect().top;
      if (top >= noteBottom - 1 && top < nearestTop) nearestTop = top;
    }
    if (nearestTop !== Infinity && nearestTop - noteBottom <= 0) found.push('note touches the button below it');
    return found;
  });
  expect(problems).toEqual([]);
});
