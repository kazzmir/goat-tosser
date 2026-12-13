import { expect, test, type Page } from '@playwright/test';
import { aimAtGoat, installGoatAimProbe } from './goat-aim';

type AudioProbe = Window & { playedClips?: string[]; launchVolume?: number };
const played = (page: Page) => page.evaluate(() => (window as AudioProbe).playedClips);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.addInitScript(() => {
    const clips = (window as AudioProbe).playedClips = [] as string[];
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const playback = originalPlay.call(this);
      const file = this.src.split('/').pop();
      if (file === 'hawk-launch.mp3') (window as AudioProbe).launchVolume = this.volume;
      if (file === 'hawk-launch.mp3' || file?.startsWith('goat-splat-')) {
        void playback.then(() => { clips.push(file); }, () => {});
      }
      return playback;
    };
  });
});

test('launch audio is on by default and can be muted', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const viewport = (await page.locator('#viewport').boundingBox())!;
  const fire = () => page.mouse.click(viewport.x + viewport.width * .45, viewport.y + viewport.height * .32);
  await expect(page.getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'true');
  const slider = page.getByRole('slider', { name: 'Sound volume' });
  await expect(slider).toHaveValue('100');
  await slider.evaluate((element: HTMLInputElement) => {
    element.value = '50';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await fire();
  await expect(page.locator('#shots')).toHaveText('01');
  await expect.poll(() => played(page)).toEqual(['hawk-launch.mp3']);
  expect(await page.evaluate(() => (window as AudioProbe).launchVolume)).toBeCloseTo(.29);
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await fire();
  await expect(page.locator('#shots')).toHaveText('02');
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  expect(await played(page)).toEqual(['hawk-launch.mp3']);
});

test('goat landings play different recorded splats at impact', async ({ page }) => {
  test.setTimeout(65_000);
  await installGoatAimProbe(page);
  await page.goto('/');
  await aimAtGoat(page, 2);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.locator('#viewport').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#status')).toHaveText('GOAT AIRBORNE');
  expect(await played(page)).toEqual(['hawk-launch.mp3']);
  await expect(page.locator('#tosses')).toHaveText('01');
  const splats = async () => (await played(page))?.filter(file => /^goat-splat-[1-6]\.mp3$/.test(file));
  await expect.poll(splats).toHaveLength(1);
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  await aimAtGoat(page, 5);
  await expect(page.locator('#target-label')).toContainText('G-05');
  await page.keyboard.press('Space');
  await expect(page.locator('#tosses')).toHaveText('02');
  await expect.poll(splats).toHaveLength(2);
  expect(new Set(await splats()).size).toBe(2);
});
