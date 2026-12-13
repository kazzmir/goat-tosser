import { expect, test } from '@playwright/test';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { aimHawkCamera, placeHawkCamera } from '../src/hawk-view';

test('the onboard camera stays in the hawk’s head and looks along its flight direction', () => {
  const camera = new PerspectiveCamera();
  const bird = new Group();
  bird.scale.setScalar(1.5);
  for (const [origin, direction] of [
    [new Vector3(12, 23, 8), new Vector3(3, 0, -5)],
    [new Vector3(-7, 40, -14), new Vector3(0, 4, 8)],
  ]) {
    bird.position.copy(origin);
    bird.lookAt(origin.clone().add(direction));
    placeHawkCamera(camera, bird);
    expect(camera.position.distanceTo(bird.localToWorld(new Vector3(0, .14, .73)))).toBeLessThan(1e-8);
    expect(camera.getWorldDirection(new Vector3()).dot(direction.normalize())).toBeCloseTo(1, 8);
  }
});

test('the mounted camera tracks a falling target and zooms as it moves away', () => {
  const camera = new PerspectiveCamera(65);
  const bird = new Group();
  bird.position.set(0, 30, 8);
  placeHawkCamera(camera, bird);
  const start = camera.position.clone();
  const goat = new Vector3(1, 28, 7);
  aimHawkCamera(camera, 65, goat);
  const nearFov = camera.fov;
  goat.set(12, 0, -70);
  aimHawkCamera(camera, 65, goat);
  expect(camera.position.distanceTo(start)).toBe(0);
  expect(camera.getWorldDirection(new Vector3()).dot(goat.clone().sub(start).normalize())).toBeCloseTo(1, 8);
  expect(camera.fov).toBeLessThan(nearFov);
  aimHawkCamera(camera, 65);
  expect(camera.fov).toBe(65);
});

test('Hawk View shows the perched overlay and switches to the onboard view in flight', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 660 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Hawk View' });
  const overlay = page.locator('#hawk-overlay'), markers = page.locator('#markers');
  await expect(toggle).toContainText('(key H)');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(overlay).toBeHidden();
  await page.keyboard.press('h');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(overlay).toBeVisible();
  expect(await overlay.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const box = (await page.locator('#viewport').boundingBox())!;
  await page.mouse.click(box.x + box.width * .45, box.y + box.height * .32);
  await expect(page.locator('#status')).toHaveText('HAWK IN FLIGHT');
  await expect(overlay).toBeHidden();
  await expect(markers).toBeHidden();
  await expect(page.locator('#reticle')).toBeHidden();
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  await expect(overlay).toBeVisible();
  await expect(markers).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(overlay).toBeHidden();
});

test('Hawk View frames the goat from pickup through impact', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 660 });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const focus = 'aimHawkCamera(hawkCamera, camera.aspect < 1 ? 72 : 65, watchedToss?.point, watchedToss?.subjectHeight);';
    const probe = `${focus} if (phase === 'lift' && watchedToss) window.__pickupFocus = watchedToss.point.clone().project(hawkCamera).toArray();`;
    await route.fulfill({ response, body: source.replace(focus, probe) });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Hawk View' }).click();
  const target = page.locator('.marker[data-goat="2"]');
  await expect(target).toBeVisible();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 6);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => {
    const position = (window as Window & { __pickupFocus?: number[] }).__pickupFocus;
    return position && Math.abs(position[0]) < .1 && Math.abs(position[1]) < .1 && Math.abs(position[2]) < 1;
  })).toBe(true);
  await expect(page.locator('#status')).toHaveText('GOAT AIRBORNE');
  const points = page.locator('#fall-score'), overlay = page.locator('#hawk-overlay');
  await expect(points).toBeVisible();
  await expect(points).toHaveText(/^\+[1-9]\d*$/);
  await expect(page.locator('#tosses')).toHaveText('01');
  await expect(overlay).toBeHidden();
  await expect(overlay).toBeVisible();
});
