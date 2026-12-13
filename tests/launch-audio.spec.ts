import { expect, test, type Page } from '@playwright/test';
import { aimAtGoat, installGoatAimProbe } from './goat-aim';

type AudioProbe = Window & { playedClips?: string[] };
const played = (page: Page) => page.evaluate(() => (window as AudioProbe).playedClips);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.addInitScript(() => {
    const clips = (window as AudioProbe).playedClips = [] as string[];
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const playback = originalPlay.call(this);
      const file = this.src.split('/').pop();
      if (file) void playback.then(() => { clips.push(file); }, () => {});
      return playback;
    };
  });
});

test('accepted launches play the recorded hawk cry only when sound is enabled', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const viewport = (await page.locator('#viewport').boundingBox())!;
  const fire = () => page.mouse.click(viewport.x + viewport.width * .45, viewport.y + viewport.height * .32);
  await fire();
  await expect(page.locator('#shots')).toHaveText('01');
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  expect(await played(page)).toEqual([]);
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await fire();
  await expect(page.locator('#shots')).toHaveText('02');
  await expect.poll(() => played(page)).toEqual(['hawk-launch.mp3']);
});

test('a goat landing plays the recorded splat at impact', async ({ page }) => {
  await installGoatAimProbe(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await aimAtGoat(page, 2);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.locator('#viewport').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#status')).toHaveText('GOAT AIRBORNE');
  expect(await played(page)).toEqual(['hawk-launch.mp3']);
  await expect(page.locator('#tosses')).toHaveText('01');
  await expect.poll(() => played(page)).toEqual(['hawk-launch.mp3', 'goat-splat.mp3']);
});
