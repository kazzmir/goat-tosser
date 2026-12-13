import { expect, test } from '@playwright/test';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { placeHawkCamera } from '../src/hawk-view';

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

test('Hawk View shows the perched overlay and switches to the onboard view in flight', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 660 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Hawk View' });
  const overlay = page.locator('#hawk-overlay'), markers = page.locator('#markers');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(overlay).toBeHidden();
  await toggle.click();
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
