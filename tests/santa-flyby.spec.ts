import { expect, test } from '@playwright/test';
import { Scene, Vector3 } from 'three';
import { createSantaFlyby, santaBonus } from '../src/santa-flyby';
import { random } from '../src/world';

test('Santa only flies in snow and the bonus can be claimed once per crossing', () => {
  const scene = new Scene(), eye = new Vector3(20, 50, 183);
  const santa = createSantaFlyby(scene, { floor: 0, summit: 60 }, () => 0, random(42));
  const target = new Vector3();
  santa.update(30, false, eye);
  expect(scene.getObjectByName('santa-sleigh')).toBeUndefined();
  for (let i = 0; i < 84 && !santa.aimPoint(0, target); i++) santa.update(.25, true, eye);
  expect(scene.getObjectByName('santa-sleigh')).toBeDefined();
  expect(santa.aimPoint(0, target)).toBe(true);
  const start = target.clone();
  expect(santa.aimPoint(1, target)).toBe(true);
  expect(target.distanceTo(start)).toBeGreaterThan(10);
  expect(santa.claim()).toBe(true);
  expect(santa.claim()).toBe(false);
  expect(santa.aimPoint(0, target)).toBe(false);
  expect(santaBonus).toBe(1000);
  santa.update(0, false, eye);
  expect(scene.getObjectByName('santa-sleigh')).toBeUndefined();
});

test('hitting Santa with a hawk adds 1,000 points without counting a goat toss', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 960, height: 680 });
  await page.route('**/src/santa-flyby.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll('11 + random() * 9', '.25') });
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const lock = 'santaLocked = Math.hypot(x - px, y - py) < best;';
    await route.fulfill({ response, body: (await response.text()).replace(lock, `window.__santaAim = [x, y]; ${lock}`) });
  });
  await page.goto('/?range=4');
  const range = (await page.locator('#viewport').boundingBox())!;
  await expect(async () => {
    const point = await page.evaluate(() => (window as Window & { __santaAim?: [number, number] }).__santaAim);
    expect(point).toBeDefined();
    const [x, y] = point!;
    expect(x).toBeGreaterThan(range.width * .30);
    expect(x).toBeLessThan(range.width * .70);
    await page.mouse.move(range.x + x, range.y + y);
    await expect(page.locator('#target-label')).toContainText('SANTA', { timeout: 350 });
  }).toPass({ timeout: 35_000, intervals: [100, 220, 350] });
  await page.keyboard.press('Space');
  await expect(page.locator('#total-score')).toHaveText('1,000');
  await expect(page.locator('#toast')).toHaveText('SANTA BONUS · +1,000 PTS');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(page.locator('#shots')).toHaveText('01');
});
