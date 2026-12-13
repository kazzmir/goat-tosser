import { expect, test } from '@playwright/test';
import { DirectionalLight, Mesh, Scene, Vector3 } from 'three';
import { landscape } from '../src/world';
import { aimAtGoat, installGoatAimProbe } from './goat-aim';

test('the terrain accepts a real sun shadow projected along the directional light', () => {
  const scene = new Scene(), range = landscape(scene);
  const terrain = scene.getObjectByName('mountain-surface') as Mesh;
  const sun = scene.getObjectByName('sunlight') as DirectionalLight;
  const hoof = new Vector3(9, 45, 21);
  const originalDirection = sun.target.position.clone().sub(sun.position).normalize();
  range.focusSunShadow(hoof);
  scene.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  const direction = sun.target.position.clone().sub(sun.position).normalize();
  const source = hoof.clone().project(sun.shadow.camera);
  const shadow = hoof.clone().addScaledVector(direction, 42).project(sun.shadow.camera);
  expect(terrain.receiveShadow).toBe(true);
  expect(direction.distanceTo(originalDirection)).toBeLessThan(1e-8);
  expect(shadow.x).toBeCloseTo(source.x, 8);
  expect(shadow.y).toBeCloseTo(source.y, 8);
  expect(shadow.z).toBeGreaterThan(source.z);

  const hawk = new Vector3(-60, 59, 71);
  range.focusSunShadow(hoof, hawk);
  scene.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  for (const caster of [hoof, hawk]) {
    const projected = caster.clone().project(sun.shadow.camera);
    expect(Math.abs(projected.x)).toBeLessThan(1);
    expect(Math.abs(projected.y)).toBeLessThan(1);
  }
});

test('the goat casts a shadow from pickup until landing', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await installGoatAimProbe(page, source => {
    const draw = 'renderer.render(scene, view);';
    return source.replace(draw, `${draw}
      if (grabbed) (window.__goatShadows ??= {})[phase] = {
        map: Boolean(scene.getObjectByName('sunlight').shadow.map),
        caster: grabbed.group.children.some(part => part.castShadow),
        terrain: scene.getObjectByName('mountain-surface').receiveShadow,
      };
      if (tosses === 1) window.__goatShadowCleared = goats.every(g => !g.group.children.some(part => part.castShadow));`);
  });
  await page.goto('/');
  await aimAtGoat(page, 2);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  type ShadowProbe = Window & { __goatShadows?: Record<string, { map: boolean; caster: boolean; terrain: boolean }>; __goatShadowCleared?: boolean };
  const cast = { map: true, caster: true, terrain: true };
  await expect.poll(() => page.evaluate(() => (window as ShadowProbe).__goatShadows)).toEqual({ lift: cast, fall: cast });
  await expect(page.locator('#tosses')).toHaveText('01');
  await expect.poll(() => page.evaluate(() => (window as ShadowProbe).__goatShadowCleared)).toBe(true);
});

test('the flying hawk still casts a terrain shadow in Hawk View', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 660 });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const draw = 'renderer.render(scene, view);';
    const probe = `${draw}
      if (flying && view === hawkCamera) {
        const sun = scene.getObjectByName('sunlight');
        const hawkPart = activeHawk.bird.group.children.find(part => part.castShadow);
        window.__hawkShadow = {
          active: Boolean(hawkPart && sun.shadow.map),
          hiddenFromView: Boolean(hawkPart && !hawkPart.layers.test(view.layers)),
          includedInShadow: Boolean(hawkPart && hawkPart.layers.test(sun.shadow.camera.layers)),
        };
      }`;
    await route.fulfill({ response, body: source.replace(draw, probe) });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Hawk View' }).click();
  const box = (await page.locator('#viewport').boundingBox())!;
  await page.mouse.click(box.x + box.width * .45, box.y + box.height * .32);
  await expect.poll(() => page.evaluate(() => (window as Window & { __hawkShadow?: Record<string, boolean> }).__hawkShadow))
    .toEqual({ active: true, hiddenFromView: true, includedInShadow: true });
});
