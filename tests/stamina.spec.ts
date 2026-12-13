import { expect, test } from '@playwright/test';
import { HawkStamina } from '../src/stamina';

test('three flights spend the reserve, and five perched seconds restore one flight', () => {
  const stamina = new HawkStamina();
  stamina.reset(0);
  for (let flight = 0; flight < 3; flight++) {
    const start = flight * 10_000;
    expect(stamina.launch(start)).toBe(true);
    expect(stamina.available(start + 10_000)).toBe(2 - flight);
    stamina.perch(start + 10_000);
  }

  expect(stamina.available(30_000)).toBe(0);
  expect(stamina.available(32_500)).toBe(.5);
  expect(stamina.launch(34_999)).toBe(false);
  expect(stamina.launch(35_000)).toBe(true);
  expect(stamina.available(50_000)).toBe(0);
  stamina.perch(50_000);
  expect(stamina.available(70_000)).toBe(3);
  stamina.reset(70_000);
  expect(stamina.available(70_000)).toBe(3);
});

test('the HUD blocks a fourth shot until the hawk recovers enough stamina', async ({ page }) => {
  test.setTimeout(65_000);
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const box = (await page.locator('#viewport').boundingBox())!;
  const x = box.x + box.width * .45, y = box.y + box.height * .32;
  const meter = page.getByRole('meter', { name: 'Hawk stamina' });
  const shots = page.locator('#shots');
  const launch = page.getByRole('button', { name: 'Launch hawk' });
  await expect(meter).toHaveAttribute('aria-valuenow', '3');
  for (let i = 1; i <= 3; i++) {
    await expect(launch).toBeEnabled();
    await page.mouse.click(x, y);
    await expect(shots).toHaveText(`0${i}`);
    if (i === 1) await expect(meter).toHaveAttribute('aria-valuenow', '2');
  }
  await expect(page.locator('#status')).toHaveText('RECOVERING STAMINA');
  await expect(launch).toBeDisabled();
  await page.keyboard.press('Space');
  await expect(shots).toHaveText('03');
  await expect(launch).toBeEnabled();
  await page.keyboard.press('Space');
  await expect(shots).toHaveText('04');
});
