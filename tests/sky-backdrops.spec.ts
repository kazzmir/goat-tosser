import { expect, test } from '@playwright/test';
import { backdropForRange } from '../src/sky-backdrops';

const daylight = [1, 3, 5].map(level => backdropForRange(level, false, false));
const night = [2, 6, 10].map(level => backdropForRange(level, true, false));
const snow = [4, 8, 12].map(level => backdropForRange(level, false, true));

test('each weather mode cycles through three distinct backdrops', () => {
  expect(new Set([...daylight, ...night, ...snow]).size).toBe(9);
  expect(backdropForRange(7, false, false)).toBe(daylight[0]);
  expect(backdropForRange(14, true, false)).toBe(night[0]);
  expect(backdropForRange(16, false, true)).toBe(snow[0]);
});

test('range and developer lighting select the appropriate illustrated skies', async ({ page }) => {
  await page.goto('/?range=8');
  await expect(page.locator('.sky')).toHaveCSS('background-image', /alpine-snow-whiteout\.svg/);
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('button', { name: 'Developer mode' }).click();
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(page.locator('.sky')).toHaveCSS('background-image', /alpine-night-aurora\.svg/);
  await page.getByRole('button', { name: 'Daylight', exact: true }).click();
  await page.getByRole('button', { name: 'Snow', exact: true }).click();
  await expect(page.locator('.sky')).toHaveCSS('background-image', /alpine\.svg/);
  const nextBackdrop = page.getByRole('button', { name: 'Change Background' });
  for (const file of ['alpine-day-glacier.svg', 'alpine-day-gold.svg', 'alpine.svg']) {
    await nextBackdrop.click();
    await expect(page.locator('.sky')).toHaveCSS('background-image', new RegExp(`${file.replace('.', '\\.')}"?\\)$`));
  }
  await expect(page.locator('#range')).toHaveAttribute('data-weather', 'clear');
  const valid = await page.evaluate(async (files) => Promise.all(files.map(async file => {
    const response = await fetch(`/${file}`);
    if (!response.ok) return false;
    const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    return svg.documentElement.localName === 'svg' && !svg.querySelector('parsererror');
  })), [...daylight, ...night, ...snow]);
  expect(valid.every(Boolean)).toBe(true);
});
