import { expect, test } from '@playwright/test';

test('developer mode shows live FPS and a growing frame-time graph', async ({ page }) => {
  await page.goto('/');
  const tools = page.getByRole('region', { name: 'Developer tools' });
  await expect(tools).toBeHidden();
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('button', { name: 'Developer mode' }).click();
  await expect(tools).toBeVisible();
  await expect(page.locator('#developer-fps')).toHaveText(/^[1-9]\d* FPS$/);
  await expect(page.locator('#developer-frame-time')).toHaveText(/^\d+\.\d ms$/);
  const graph = page.getByRole('img', { name: 'Render frame time history' });
  await expect(graph).toBeVisible();
  await expect.poll(async () => {
    const points = await graph.locator('polyline').getAttribute('points');
    return points?.split(' ').length ?? 0;
  }).toBeGreaterThan(2);
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('button', { name: 'Developer mode' }).click();
  await expect(tools).toBeHidden();
});
