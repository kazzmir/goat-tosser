import { expect, test } from '@playwright/test';
import { Mesh, Scene, Vector2, Vector3 } from 'three';
import { createSnowfall, snowWindAt } from '../src/snowfall';
import { landscape } from '../src/world';

test('snow falls downward while the wind veers', () => {
  const firstWind = snowWindAt(0, new Vector2()), laterWind = snowWindAt(15, new Vector2());
  expect(firstWind.normalize().dot(laterWind.normalize())).toBeLessThan(.4);
  const scene = new Scene(), snowfall = createSnowfall(scene, () => .5, 1);
  snowfall.flakes.visible = true;
  const position = snowfall.flakes.geometry.getAttribute('position');
  const eye = new Vector3(0, 25, 0);
  snowfall.update(0, 0, eye, 680, false);
  const start = new Vector3().fromBufferAttribute(position, 0);
  snowfall.update(.2, 0, eye, 680, false);
  const fallen = new Vector3().fromBufferAttribute(position, 0);
  expect(fallen.y).toBeLessThan(start.y);
  expect(Math.hypot(fallen.x - start.x, fallen.z - start.z)).toBeGreaterThan(.4);
});

test('snow coats the terrain without moving its geometry', () => {
  const scene = new Scene(), range = landscape(scene, 4);
  const surface = scene.getObjectByName('mountain-surface') as Mesh;
  const dayColors = surface.geometry.getAttribute('color');
  const positions = surface.geometry.getAttribute('position');
  range.setSnow(true);
  expect(surface.geometry.getAttribute('color')).not.toBe(dayColors);
  expect(surface.geometry.getAttribute('position')).toBe(positions);
  range.setSnow(false);
  expect(surface.geometry.getAttribute('color')).toBe(dayColors);
});

test('Range 04 starts snowy and developer mode can toggle the snow', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.goto('/?range=4');
  await expect(page.locator('#range')).toHaveAttribute('data-weather', 'snow');
  await expect(page.locator('.sky')).toHaveCSS('background-image', /alpine-snow\.svg/);
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('button', { name: 'Developer mode' }).click();
  const toggle = page.getByRole('button', { name: 'Snow', exact: true });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(page.locator('#range')).toHaveAttribute('data-weather', 'clear');
  await toggle.click();
  await expect(page.locator('#range')).toHaveAttribute('data-weather', 'snow');
});
