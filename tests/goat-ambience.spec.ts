import { expect, test } from '@playwright/test';

type GoatAudioProbe = Window & { bleats?: string[]; clearHerd?: () => void };

test('living goats bleat occasionally and the calls stop when the herd is gone', async ({ page }) => {
  await page.addInitScript(() => {
    const probe = window as GoatAudioProbe;
    probe.bleats = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const playback = play.call(this);
      const file = this.src.split('/').pop();
      if (file?.startsWith('goat-bleat-')) void playback.then(() => { probe.bleats!.push(file); }, () => {});
      return playback;
    };
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const body = source.replace('now + 4 + Math.random() * 6', 'now + .25')
      .replace('now + 8 + Math.random() * 11', 'now + 1.6')
      .replace('const tossGoal = goats.filter', 'window.clearHerd = () => goats.forEach(g => { g.alive = false; }); const tossGoal = goats.filter');
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Orbit right' }).click();
  const bleats = () => page.evaluate(() => (window as GoatAudioProbe).bleats ?? []);
  await expect.poll(async () => (await bleats()).length).toBeGreaterThanOrEqual(2);
  const heard = await bleats();
  expect(heard[1]).not.toBe(heard[0]);
  await page.evaluate(() => (window as GoatAudioProbe).clearHerd!());
  await page.waitForTimeout(1850);
  expect(await bleats()).toEqual(heard);
});
