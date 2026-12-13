import { expect, test } from '@playwright/test';
import { Scene } from 'three';
import { height, landscape } from '../src/world';

test('the next range has different, repeatable terrain', () => {
  const samples = () => [height(0, 0), height(-16, -6), height(21, -12), height(11, 26)];
  landscape(new Scene(), 1);
  const first = samples();
  landscape(new Scene(), 2);
  const second = samples();
  expect(second).not.toEqual(first);
  landscape(new Scene(), 2);
  expect(samples()).toEqual(second);
});

test('clearing the range shows the final total and advances to a fresh range', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  const script = '**/src/main.ts*';
  await page.route(script, async route => {
    const response = await route.fetch();
    const source = await response.text();
    // Start one goat short of a clear, then play the last toss normally.
    const fixture = `reset(true);
      for (const goat of goats) {
        if (goat.index === 1) continue;
        goat.alive = false;
        goat.group.visible = goat.shade.visible = false;
      }
      tosses = tossGoal - 1;
      tossesLabel.textContent = pad(tosses);
      totalPoints = 1200;
      totalScore.textContent = '1,200';`;
    await route.fulfill({ response, body: source.replace('reset(true);', fixture) });
  });
  await page.goto('/');
  const summary = page.getByRole('region', { name: 'Range cleared' });
  await expect(summary).toBeHidden();
  const target = page.locator('.marker[data-goat="2"]');
  await expect(target).toBeVisible();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 6);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  await expect(summary).toBeVisible();
  await expect(page.locator('#score-reveal')).toBeHidden();
  const lastPoints = Number(await page.locator('#landed-score').textContent());
  expect(lastPoints).toBeGreaterThan(0);
  await expect(page.locator('#range-final-score')).toHaveText((1200 + lastPoints).toLocaleString('en-US'));
  await page.unroute(script);
  await page.getByRole('button', { name: 'Next range' }).click();
  await expect(page).toHaveURL(/\?range=2$/);
  await expect(page.locator('.intro [data-range-number]')).toHaveText('02');
  await expect(page.locator('#total-score')).toHaveText('0');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(summary).toBeHidden();
});
