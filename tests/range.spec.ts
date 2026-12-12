import { expect, test } from '@playwright/test';

test('aim, launch, toss, miss and restock the range', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const target = page.locator('.marker[data-goat="2"]');
  await expect(target).toBeVisible();
  await expect(target).toBeEmpty();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 6);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  await expect(page.locator('#shots')).toHaveText('01');
  await expect(page.locator('#status')).toContainText('GOAT AIRBORNE');
  await expect(page.locator('#tosses')).toHaveText('01');
  await expect(target).toBeHidden();
  await expect(page.locator('#launch')).toBeEnabled();
  await page.mouse.click(1050, 106);
  await expect(page.locator('#toast')).toContainText('FLEW PAST THE RANGE');
  await expect(page.locator('#status')).toContainText('RECALLING HAWK');
  await expect(page.locator('#launch')).toBeDisabled();
  await expect(page.locator('#launch')).toBeEnabled();
  await expect(page.locator('#shots')).toHaveText('02');
  await expect(page.locator('#tosses')).toHaveText('01');
  await page.getByRole('button', { name: 'Reset range' }).click();
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(page.locator('#shots')).toHaveText('00');
  await expect(target).toBeVisible();
});

test('a mountain collision recalls the hawk even if the player orbits', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.marker[data-goat="2"]')).toBeVisible();
  await page.mouse.click(650, 310);
  await expect(page.locator('#toast')).toContainText('HIT THE MOUNTAIN');
  await expect(page.locator('#status')).toContainText('RECALLING HAWK');
  await expect(page.locator('#launch')).toBeDisabled();
  await page.getByRole('button', { name: 'Orbit right' }).click();
  await expect(page.locator('#status')).toContainText('HAWK READY');
  await expect(page.locator('#launch')).toBeEnabled();
  await expect(page.locator('#tosses')).toHaveText('00');
});

test('orbit, open the flight manual and toggle sound', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Orbit right' }).click();
  await expect(page.locator('#bearing')).toHaveText('029°');
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await expect(page.getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'true');
});

test.describe('touchscreen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('tap to aim without firing, then launch from the controls', async ({ page }) => {
    await page.goto('/');
    const target = page.locator('.marker[data-goat="5"]');
    await expect(target).toBeVisible();
    const box = (await target.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height + 6);
    await expect(page.locator('#target-label')).toContainText('G-05');
    await expect(page.locator('#shots')).toHaveText('00');
    await page.getByRole('button', { name: 'Launch hawk' }).tap();
    await expect(page.locator('#tosses')).toHaveText('01');
  });
});
