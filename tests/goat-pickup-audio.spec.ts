import { expect, test } from '@playwright/test';
import { aimAtGoat, installGoatAimProbe } from './goat-aim';

type PickupProbe = Window & { bleats?: { file: string; phase: string }[] };

test('the goat yell plays at pickup and not as idle ambience', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await installGoatAimProbe(page);
  await page.addInitScript(() => {
    const bleats = (window as PickupProbe).bleats = [] as NonNullable<PickupProbe['bleats']>;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const playback = play.call(this);
      const file = this.src.split('/').pop();
      if (file?.startsWith('goat-bleat-')) {
        const phase = document.querySelector('#status')?.textContent?.trim() ?? '';
        void playback.then(() => { bleats.push({ file, phase }); }, () => {});
      }
      return playback;
    };
  });
  await page.goto('/');
  const bleats = () => page.evaluate(() => (window as PickupProbe).bleats);
  expect(await bleats()).toEqual([]);
  await aimAtGoat(page, 2);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  await expect.poll(bleats).toEqual([{ file: expect.stringMatching(/^goat-bleat-[1-6]\.mp3$/), phase: 'G-02 GRABBED' }]);
  await expect(page.locator('#tosses')).toHaveText('01');
  expect(await bleats()).toHaveLength(1);
});
