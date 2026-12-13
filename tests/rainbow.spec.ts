import { expect, test } from '@playwright/test';
import { BufferGeometry, Mesh, Scene, Vector3 } from 'three';
import { createAmbientBirds } from '../src/ambient-birds';
import { blackwing, defaultHawk, rainbowHawk } from '../src/hawks';
import { createRainbowTrail } from '../src/rainbow-trail';
import { HawkStamina } from '../src/stamina';
import { random } from '../src/world';

test('the rare bird spawns fully modeled and can be collected only once per crossing', () => {
  const scene = new Scene(), eye = new Vector3(30, 60, 190);
  const birds = createAmbientBirds(scene, { floor: 0, summit: 60 }, () => 0, random(94));
  expect(birds.update(11, eye)).toBe(false);
  expect(birds.update(10, eye)).toBe(true);
  const rare = birds.rainbow!;
  let triangles = 0;
  rare.group.traverse(node => {
    const mesh = node as Mesh;
    if (mesh.isMesh) triangles += (mesh.geometry.index?.count ?? 0) / 3;
  });
  expect(triangles).toBeGreaterThan(4_000);
  expect(birds.collectRainbow()).toBe(true);
  expect(rare.group.parent).toBeNull();
  expect(birds.collectRainbow()).toBe(false);
  expect(birds.update(20, eye)).toBe(false);
  expect(birds.update(23, eye)).toBe(true);
});

test('the bonus hawk has two non-regenerating flights and the advertised boosts', () => {
  expect(rainbowHawk.flightSpeed / defaultHawk.flightSpeed).toBeCloseTo(1.15);
  expect(rainbowHawk.liftCapacityKg / blackwing.liftCapacityKg).toBeCloseTo(1.15);
  const stamina = new HawkStamina(rainbowHawk.staminaBars, rainbowHawk.rechargeMsPerBar);
  stamina.reset(0, 0);
  expect(stamina.launch(100_000)).toBe(false);
  stamina.reset(110_000);
  expect(stamina.launch(110_000)).toBe(true);
  stamina.perch(120_000);
  expect(stamina.launch(180_000)).toBe(true);
  stamina.perch(200_000);
  expect(stamina.launch(300_000)).toBe(false);
});

test('the six-color trail fades and is gone within half a second', () => {
  const scene = new Scene(), eye = new Vector3(0, 0, 30);
  const trail = createRainbowTrail(scene), mesh = scene.getObjectByName('rainbow-trail') as Mesh<BufferGeometry>;
  const a = new Vector3(), b = new Vector3(2, 1, 0);
  trail.update(0, a, eye);
  trail.update(.1, b, eye);
  const color = mesh.geometry.getAttribute('color');
  const initialAlpha = color.getW(0);
  expect(mesh.geometry.drawRange.count).toBe(6 * 6);
  expect(color.getX(0)).not.toBe(color.getX(10));
  expect(initialAlpha).toBeLessThan(color.getW(12));
  trail.update(.4, undefined, eye);
  expect(color.getW(0)).toBeLessThan(initialAlpha);
  trail.update(.6, undefined, eye);
  expect(mesh.visible).toBe(false);
  expect(mesh.geometry.drawRange.count).toBe(0);
});

test('hitting a rainbow bird unlocks a selectable hawk with two charges', async ({ page }) => {
  test.setTimeout(65_000);
  await page.setViewportSize({ width: 960, height: 680 });
  // Shorten the first spawn delay and sample the projected target in the test only.
  await page.route('**/src/ambient-birds.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    await route.fulfill({ response, body: source.replace('12 + random() * 8', '0.25') });
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const lock = 'rainbowLocked = Math.hypot(x - px, y - py) < best;';
    await route.fulfill({ response, body: source.replace(lock, `window.__rainbowAim = [x, y]; ${lock}`) });
  });
  await page.goto('/?range=3');
  const bonus = page.getByRole('button', { name: 'Select Rainbow' });
  await expect(bonus).toBeHidden();
  await expect(page.locator('#markers, .marker')).toHaveCount(0);
  const range = (await page.locator('#viewport').boundingBox())!;
  await expect(async () => {
    const point = await page.evaluate(() => (window as Window & { __rainbowAim?: [number, number] }).__rainbowAim);
    expect(point).toBeDefined();
    const [x, y] = point!;
    expect(x).toBeGreaterThan(range.width * .30);
    expect(x).toBeLessThan(range.width * .70);
    await page.mouse.move(range.x + x, range.y + y);
    await expect(page.locator('#target-label')).toHaveText('RAINBOW BIRD · IN RANGE', { timeout: 350 });
  }).toPass({ timeout: 35_000, intervals: [120, 250, 350] });
  await expect(page.locator('#toast')).toBeEmpty();
  await page.keyboard.press('Space');
  await expect(page.locator('#toast')).toHaveText('RAINBOW HAWK UNLOCKED · 2 FLIGHTS');
  await expect(bonus).toBeDisabled();
  await expect(page.getByRole('meter', { name: 'Rainbow stamina' })).toHaveAttribute('aria-valuenow', '2');
  await expect(bonus).toBeEnabled();
  await page.keyboard.press('3');
  await expect(bonus).toHaveAttribute('aria-pressed', 'true');
  for (const shot of ['02', '03']) {
    await page.mouse.click(range.x + range.width * .45, range.y + range.height * .32);
    await expect(page.locator('#shots')).toHaveText(shot);
    await expect(page.locator('#status')).toHaveText('HAWK READY');
  }
  await expect(bonus).toBeHidden();
  await expect(page.getByRole('button', { name: 'Select Redtail' })).toHaveAttribute('aria-pressed', 'true');
});
