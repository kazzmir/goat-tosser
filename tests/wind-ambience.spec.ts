import { expect, test } from '@playwright/test';

type WindProbe = Window & { windLoops?: number[]; windStops?: number; masterGain?: GainNode };

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] } });

test('background wind loops on load when autoplay is allowed and follows the Sound toggle', async ({ page }) => {
  await page.addInitScript(() => {
    const probe = window as WindProbe;
    probe.windLoops = [];
    probe.windStops = 0;
    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const node = createGain.call(this);
      probe.masterGain ??= node;
      return node;
    };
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
  await expect.poll(loops).toHaveLength(1);
  expect(await page.evaluate(() => (window as WindProbe).masterGain?.context.state)).toBe('running');
  expect((await loops())![0]).toBeCloseTo(37, 2);
  const slider = page.getByRole('slider', { name: 'Sound volume' });
  await slider.press('Home');
  await expect(slider).toHaveValue('0');
  await expect.poll(() => page.evaluate(() => (window as WindProbe).masterGain?.gain.value)).toBeLessThan(.01);
  await slider.press('End');
  await expect.poll(() => page.evaluate(() => (window as WindProbe).masterGain?.gain.value)).toBeGreaterThan(.99);
  await page.getByRole('button', { name: 'Mute sound' }).click();
  expect(await page.evaluate(() => (window as WindProbe).windStops)).toBe(1);
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await expect.poll(loops).toHaveLength(2);

  await page.getByRole('button', { name: 'Mute wind' }).click();
  expect(await page.evaluate(() => (window as WindProbe).windStops)).toBe(2);
  await expect(page.getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => (window as WindProbe).masterGain?.gain.value)).toBeGreaterThan(.99);
  await page.goto('/?range=2');
  const windToggle = page.getByRole('button', { name: 'Enable wind' });
  await expect(windToggle).toHaveAttribute('aria-pressed', 'false');
  expect(await loops()).toEqual([]);
  await windToggle.click();
  await expect.poll(loops).toHaveLength(1);
});
