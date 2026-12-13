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
