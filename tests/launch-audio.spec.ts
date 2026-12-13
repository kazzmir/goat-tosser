import { expect, test } from '@playwright/test';

test('accepted launches play the recorded hawk cry only when sound is enabled', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.addInitScript(() => {
    const probe = window as Window & { hawkCries?: number };
    probe.hawkCries = 0;
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const playback = originalPlay.call(this);
      if (this.src.endsWith('/audio/hawk-launch.mp3')) {
        void playback.then(() => { probe.hawkCries!++; }, () => {});
      }
      return playback;
    };
  });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const viewport = (await page.locator('#viewport').boundingBox())!;
  const fire = () => page.mouse.click(viewport.x + viewport.width * .45, viewport.y + viewport.height * .32);
  const cries = () => page.evaluate(() => (window as Window & { hawkCries?: number }).hawkCries);
  await fire();
  await expect(page.locator('#shots')).toHaveText('01');
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  expect(await cries()).toBe(0);
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await fire();
  await expect(page.locator('#shots')).toHaveText('02');
  await expect.poll(cries).toBe(1);
});
