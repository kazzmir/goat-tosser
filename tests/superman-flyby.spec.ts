import { expect, test } from '@playwright/test';
import { Scene, Vector3 } from 'three';
import { createSupermanFlyby, supermanBonus } from '../src/superman-flyby';
import { random } from '../src/world';

test('a Superman flyby only exists when enabled and is removed after a hit', () => {
  const scene = new Scene(), eye = new Vector3(20, 55, 183), target = new Vector3();
  const superman = createSupermanFlyby(scene, { floor: 0, summit: 60 }, () => 0, random(73));
  superman.update(50, false, eye);
  expect(scene.getObjectByName('superman-flyby')).toBeUndefined();
  for (let i = 0; i < 92 && !superman.aimPoint(0, target); i++) superman.update(.25, true, eye);
  expect(scene.getObjectByName('superman-flyby')).toBeDefined();
  expect(superman.aimPoint(0, target)).toBe(true);
  expect(superman.claim()?.point.distanceTo(target)).toBeLessThan(1e-8);
  expect(superman.claim()).toBeUndefined();
  expect(scene.getObjectByName('superman-flyby')).toBeUndefined();
  expect(supermanBonus).toBe(1500);
});

test('hitting Superman in a clear daylight range explodes him and awards 1,500 points', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 960, height: 680 });
  await page.route('**/src/superman-flyby.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll('13 + random() * 9', '.25') });
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const lock = 'supermanLocked = Math.hypot(x - px, y - py) < best;';
    const draw = 'renderer.render(scene, view);';
    const body = (await response.text()).replace(lock, `window.__supermanAim = [x, y]; ${lock}`)
      .replace(draw, `window.__supermanImpact = { visible: Boolean(scene.getObjectByName('superman-flyby')), debris: spray.count }; ${draw}`);
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  const range = (await page.locator('#viewport').boundingBox())!;
  await expect(async () => {
    const point = await page.evaluate(() => (window as Window & { __supermanAim?: [number, number] }).__supermanAim);
    expect(point).toBeDefined();
    const [x, y] = point!;
    expect(x).toBeGreaterThan(range.width * .30);
    expect(x).toBeLessThan(range.width * .70);
    await page.mouse.move(range.x + x, range.y + y);
    await expect(page.locator('#target-label')).toContainText('SUPERMAN', { timeout: 350 });
  }).toPass({ timeout: 35_000, intervals: [100, 220, 350] });
  await page.keyboard.press('Space');
  await expect(page.locator('#total-score')).toHaveText('1,500');
  await expect(page.locator('#toast')).toHaveText('SUPERMAN BONUS · +1,500 PTS');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect.poll(() => page.evaluate(() => (window as Window & { __supermanImpact?: { visible: boolean; debris: number } }).__supermanImpact))
    .toEqual({ visible: false, debris: 134 });
});
