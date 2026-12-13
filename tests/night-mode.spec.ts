import { expect, test } from '@playwright/test';
import { HemisphereLight, PerspectiveCamera, Scene, Vector3 } from 'three';
import { createAimSpotlight } from '../src/night-light';
import { landscape } from '../src/world';

test('night greatly dims the ambient light and the spotlight points at the reticle', () => {
  const scene = new Scene(), range = landscape(scene, 2);
  const ambient = scene.children.find(child => child instanceof HemisphereLight)!;
  const daylight = ambient.intensity;
  range.setNight(true);
  expect(ambient.intensity).toBeLessThan(daylight * .1);
  range.setNight(false);
  expect(ambient.intensity).toBe(daylight);

  const camera = new PerspectiveCamera(42, 1.6, .25, 355);
  camera.position.set(9, 75, 180);
  camera.lookAt(0, 25, 0);
  camera.updateMatrixWorld();
  const spot = createAimSpotlight(scene);
  expect(spot.light.visible).toBe(false);
  spot.light.visible = true;
  for (const [x, y] of [[-.25, .4], [.58, -.34]]) {
    spot.point(camera, x, y);
    const projected = spot.light.target.position.clone().project(camera);
    expect(spot.light.position.distanceTo(new Vector3(9, 75, 180))).toBeLessThan(1e-9);
    expect(projected.x).toBeCloseTo(x, 8);
    expect(projected.y).toBeCloseTo(y, 8);
  }
  const goat = new Vector3(8, 24, 12);
  spot.aimAt(camera.position, goat);
  expect(spot.light.position.equals(camera.position)).toBe(true);
  expect(spot.light.target.position.equals(goat)).toBe(true);
});

test('Hawk View flies away from the night spotlight without moving it off the perch', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const draw = 'renderer.render(scene, view);';
    const probe = `if (riding) window.__nightFlight = {
      lightFromPerch: spot.light.position.distanceTo(camera.position),
      viewFromPerch: view.position.distanceTo(camera.position),
    }; ${draw}`;
    await route.fulfill({ response, body: source.replace(draw, probe) });
  });
  await page.goto('/?range=2');
  await expect(page.locator('#range')).toHaveAttribute('data-lighting', 'night');
  await page.keyboard.press('h');
  await expect(page.locator('#hawk-overlay')).toBeVisible();
  const box = (await page.locator('#viewport').boundingBox())!;
  await page.mouse.click(box.x + box.width * .45, box.y + box.height * .32);
  await expect.poll(() => page.evaluate(() => {
    const frame = (window as Window & { __nightFlight?: { lightFromPerch: number; viewFromPerch: number } }).__nightFlight;
    return Boolean(frame && frame.viewFromPerch > 10 && frame.lightFromPerch < 1e-6);
  })).toBe(true);
});

test('night lighting stays on the clicked terrain while dragging or orbiting with keys', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const draw = 'renderer.render(scene, view);';
    const probe = `window.__orbitSpot = {
      point: spot.light.target.position.toArray(), pinned: Boolean(nightAnchor),
    }; ${draw}`;
    await route.fulfill({ response, body: source.replace(draw, probe) });
  });
  await page.goto('/?range=2');
  const bearing = page.locator('#bearing');
  await expect(bearing).toHaveText('013°');
  await expect(page.locator('canvas')).toBeVisible();
  const box = (await page.locator('#viewport').boundingBox())!;
  const x = box.x + box.width * .43, y = box.y + box.height * .42;
  const light = () => page.evaluate(() => {
    return (window as Window & { __orbitSpot?: { point: number[]; pinned: boolean } }).__orbitSpot;
  });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect.poll(async () => (await light())?.pinned).toBe(true);
  const initial = (await light())!.point;
  await page.mouse.move(x + 120, y + 12, { steps: 5 });
  await page.mouse.up();
  await expect(bearing).not.toHaveText('013°');
  await expect.poll(async () => (await light())?.point).toEqual(initial);
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => (await light())?.point).toEqual(initial);
  await page.mouse.move(x + 70, y + 85);
  await expect.poll(async () => (await light())?.pinned).toBe(false);
});

test('Range 02 starts at night and developer tools change lighting and spawn a rainbow bird', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.route('**/src/ambient-birds.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const probe = 'let rainbow; window.__developerRainbow = () => rainbow?.group.name;';
    await route.fulfill({ response, body: source.replace('let rainbow;', probe) });
  });
  await page.goto('/?range=2');
  const range = page.locator('#range'), tools = page.locator('#developer-tools');
  await expect(range).toHaveAttribute('data-lighting', 'night');
  await expect(page.locator('.sky')).toHaveCSS('background-image', /alpine-night\.svg/);
  await expect(tools).toBeHidden();
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('button', { name: 'Developer mode' }).click();
  await expect(tools).toBeVisible();
  await page.getByRole('button', { name: 'Daylight' }).click();
  await expect(range).toHaveAttribute('data-lighting', 'daylight');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(range).toHaveAttribute('data-lighting', 'night');
  await page.getByRole('button', { name: 'Add Rainbow Bird' }).click();
  const rainbow = await page.evaluate(() => (window as Window & { __developerRainbow?: () => string }).__developerRainbow?.());
  expect(rainbow).toBe('rainbow-bird');
  await expect(page.locator('#toast')).toBeEmpty();
});
