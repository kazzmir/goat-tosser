import { expect, test } from '@playwright/test';
import { defaultHawk, goatClasses, pointsForDrop, tossFor } from '../src/goat-physics';

test('light goats go higher but heavy goats score more on the same terrain', () => {
  const { light, standard, heavy, giant } = goatClasses;
  const lightToss = tossFor(defaultHawk, light)!;
  const normalToss = tossFor(defaultHawk, standard)!;
  const heavyToss = tossFor(defaultHawk, heavy)!;
  expect(lightToss.apexGain).toBeGreaterThan(normalToss.apexGain);
  expect(normalToss.apexGain).toBeGreaterThan(heavyToss.apexGain);
  expect(heavyToss.liftSpeed).toBeLessThan(normalToss.liftSpeed);
  expect(heavyToss.liftDuration).toBeGreaterThan(normalToss.liftDuration);
  const flatGroundScores = [light, standard, heavy].map(goat => pointsForDrop(goat, tossFor(defaultHawk, goat)!.apexGain));
  expect(flatGroundScores[0]).toBeLessThan(flatGroundScores[1]);
  expect(flatGroundScores[1]).toBeLessThan(flatGroundScores[2]);
  expect(tossFor(defaultHawk, giant)).toBeUndefined();
  expect(tossFor({ liftCapacityKg: 200 }, giant)).toBeDefined();
});

test('the giant is color-coded, cannot be lifted, and does not count toward the range goal', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 660 });
  await page.goto('/');
  const giant = page.locator('.marker[data-goat="4"]');
  const standard = page.locator('.marker[data-goat="2"]');
  await expect(giant).toBeVisible();
  await expect(page.locator('#toss-goal')).toHaveText('/ 07');
  expect(await giant.evaluate(el => getComputedStyle(el).color)).not.toBe(await standard.evaluate(el => getComputedStyle(el).color));
  const box = (await giant.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 6);
  await expect(page.locator('#target-label')).toContainText('158 KG · TOO HEAVY');
  await page.keyboard.press('Space');
  await expect(page.locator('#shots')).toHaveText('01');
  await expect(page.locator('#toast')).toHaveText('TOO HEAVY · NEEDS A STRONGER HAWK');
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(page.locator('#total-score')).toHaveText('0');
  await expect(giant).toBeVisible();
});
