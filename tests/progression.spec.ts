import { expect, test } from '@playwright/test';
import { Scene } from 'three';
import { height, landscape } from '../src/world';
import { aimAtGoat, installGoatAimProbe, mainScript } from './goat-aim';
import { rangeRules } from '../src/range-rules';

test('range targets rise, time has a floor, and hawks unlock on Range 03', () => {
  expect(rangeRules(1)).toEqual({ seconds: 120, targetScore: 650, upgrades: false });
  expect(rangeRules(2)).toEqual({ seconds: 112, targetScore: 725, upgrades: false });
  expect(rangeRules(3)).toEqual({ seconds: 104, targetScore: 800, upgrades: true });
  expect(rangeRules(30)).toEqual({ seconds: 60, targetScore: 1300, upgrades: true });
});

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
  await installGoatAimProbe(page, source => {
    // Start one goat short of a clear, then play the last toss normally.
    const fixture = `reset(true);
      if (!sessionStorage.getItem('finished-range-fixture')) {
        sessionStorage.setItem('finished-range-fixture', 'yes');
        for (const goat of goats) {
          if (goat.index === 1) continue;
          goat.alive = false;
          goat.group.visible = goat.shade.visible = false;
        }
        tosses = tossGoal - 1;
        tossesLabel.textContent = pad(tosses);
        totalPoints = 1200;
        totalScore.textContent = '1,200';
      }`;
    return source.replace('reset(true);', fixture);
  });
  await page.goto('/');
  const summary = page.getByRole('region', { name: 'Range cleared' });
  await expect(summary).toBeHidden();
  await page.getByRole('button', { name: 'Mute sound' }).click();
  const slider = page.getByRole('slider', { name: 'Sound volume' });
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('99');
  await page.locator('#viewport').focus();
  await aimAtGoat(page, 2);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  await expect(summary).toBeVisible();
  await expect(page.locator('#score-reveal')).toBeHidden();
  const lastPoints = Number(await page.locator('#landed-score').textContent());
  expect(lastPoints).toBeGreaterThan(0);
  await expect(page.locator('#range-final-score')).toHaveText((1200 + lastPoints).toLocaleString('en-US'));
  await page.unroute(mainScript);
  await page.getByRole('button', { name: 'Next range' }).click();
  await expect(page).toHaveURL(/\?range=2$/);
  await expect(page.getByRole('button', { name: 'Enable sound' })).toHaveAttribute('aria-pressed', 'false');
  await expect(slider).toHaveValue('99');
  await expect(page.locator('#range-target')).toHaveText('725');
  await expect(page.getByRole('button', { name: 'Select Blackwing' })).toHaveCount(0);
  await expect(page.locator('#total-score')).toHaveText('0');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(summary).toBeHidden();
  await expect(page.getByText('THE ALPINE ARCADE', { exact: false })).toHaveCount(0);
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#range-target')).toHaveText('650');
  await expect(page.getByRole('timer')).toHaveText('2:00');
  await expect(page.getByRole('button', { name: 'Enable sound' })).toBeVisible();
});

for (const score of [0, 650]) {
  test(`the timer ends the range and ${score === 650 ? 'allows advancement at the target' : 'requires a retry below the target'}`, async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 680 });
    await page.clock.install();
    await installGoatAimProbe(page, source => source.replace('reset(true);', `reset(true); totalPoints = ${score}; totalScore.textContent = '${score}';`));
    await page.goto('/');
    const timer = page.getByRole('timer');
    await expect(timer).toHaveText('2:00');
    await expect(page.getByRole('button', { name: /^Select / })).toHaveCount(1);
    await aimAtGoat(page, 4);
    await expect(page.locator('#target-label')).toContainText('50 KG · STANDARD');
    await page.clock.fastForward(120_000);
    await expect(timer).toHaveText('0:00');
    const summary = page.getByRole('region', { name: 'Time’s up' });
    await expect(summary).toBeVisible();
    await expect(page.locator('#range-final-score')).toHaveText(String(score));
    await page.mouse.click(700, 385);
    await expect(page.locator('#shots')).toHaveText('00');
    const next = page.getByRole('button', { name: 'Next range' });
    const retry = page.getByRole('button', { name: 'Retry range' });
    if (score === 650) {
      await expect(next).toBeVisible();
      await expect(retry).toBeHidden();
    } else {
      await expect(next).toBeHidden();
      await expect(retry).toBeVisible();
      await retry.click();
      await expect(summary).toBeHidden();
      await expect(timer).toHaveText('2:00');
    }
  });
}
