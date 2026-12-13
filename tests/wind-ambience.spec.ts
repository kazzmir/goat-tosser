import { expect, test } from '@playwright/test';

type WindProbe = Window & { windLoops?: number[]; windStops?: number };

test('background wind loops after interaction and follows the Sound toggle', async ({ page }) => {
  await page.addInitScript(() => {
    const probe = window as WindProbe;
    probe.windLoops = [];
    probe.windStops = 0;
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (this.loop && this.buffer) probe.windLoops!.push(this.buffer.duration);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      stop.apply(this, args);
      if (this.loop) probe.windStops!++;
    };
  });
  await page.goto('/');
  const loops = () => page.evaluate(() => (window as WindProbe).windLoops);
  expect(await loops()).toEqual([]);
  await page.getByRole('button', { name: 'Orbit right' }).click();
  await expect.poll(loops).toHaveLength(1);
  expect((await loops())![0]).toBeCloseTo(37, 2);
  await page.getByRole('button', { name: 'Mute sound' }).click();
  expect(await page.evaluate(() => (window as WindProbe).windStops)).toBe(1);
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await expect.poll(loops).toHaveLength(2);
});
