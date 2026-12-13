import { expect, test } from '@playwright/test';
import { HawkStamina } from '../src/stamina';
import { blackwing } from '../src/hawks';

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

test('Blackwing regenerates at 80% of Redtail’s rate', () => {
  const stamina = new HawkStamina(blackwing.staminaBars, blackwing.rechargeMsPerBar);
  stamina.reset(0);
  expect(stamina.launch(0)).toBe(true);
  stamina.perch(1000);
  expect(stamina.launch(1000)).toBe(true);
  stamina.perch(2000);
  expect(stamina.available(7000)).toBe(.8);
  expect(stamina.launch(8249)).toBe(false);
  expect(stamina.launch(8250)).toBe(true);
});

test('the HUD blocks a fourth shot until the hawk recovers enough stamina', async ({ page }) => {
  test.setTimeout(65_000);
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const box = (await page.locator('#viewport').boundingBox())!;
  const x = box.x + box.width * .45, y = box.y + box.height * .32;
  const meter = page.getByRole('meter', { name: 'Redtail stamina' });
  const portrait = page.getByRole('button', { name: 'Select Redtail' }).locator('img');
  await expect(portrait).toHaveJSProperty('complete', true);
  await expect(portrait).toBeVisible();
  expect(await portrait.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const portraitBox = (await portrait.boundingBox())!;
  const meterBox = (await meter.boundingBox())!;
  expect(portraitBox.x).toBeGreaterThan(box.width / 2);
  expect(portraitBox.y).toBeGreaterThan(box.y + box.height / 2);
  expect(meterBox.y).toBeGreaterThan(portraitBox.y + portraitBox.height);
  const shots = page.locator('#shots');
  const status = page.locator('#status');
  await expect(meter).toHaveAttribute('aria-valuenow', '3');
  for (let i = 1; i <= 3; i++) {
    await expect(status).toHaveText('HAWK READY');
    await page.mouse.click(x, y);
    await expect(shots).toHaveText(`0${i}`);
    if (i === 1) await expect(meter).toHaveAttribute('aria-valuenow', '2');
  }
  await expect(status).toHaveText('RECOVERING STAMINA');
  await page.keyboard.press('Space');
  await expect(shots).toHaveText('03');
  await expect(status).toHaveText('HAWK READY');
  await page.keyboard.press('Space');
  await expect(shots).toHaveText('04');
});
