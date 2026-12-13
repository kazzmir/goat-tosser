import { expect, test } from '@playwright/test';
import { Scene, Vector3 } from 'three';
import { createSantaFlyby, santaBonus } from '../src/santa-flyby';
import { random } from '../src/world';

test('Santa only flies in snow and the bonus can be claimed once per crossing', () => {
  const scene = new Scene(), eye = new Vector3(20, 50, 183);
  const santa = createSantaFlyby(scene, { floor: 0, summit: 60 }, () => 0, random(42));
  const target = new Vector3();
  santa.update(30, false, eye);
  expect(scene.getObjectByName('santa-sleigh')).toBeUndefined();
  for (let i = 0; i < 84 && !santa.aimPoint(0, target); i++) santa.update(.25, true, eye);
  expect(scene.getObjectByName('santa-sleigh')).toBeDefined();
  expect(santa.aimPoint(0, target)).toBe(true);
  const start = target.clone();
  expect(santa.aimPoint(1, target)).toBe(true);
  expect(target.distanceTo(start)).toBeGreaterThan(10);
  expect(santa.takeLaugh(() => false)).toBe(false);
  expect(santa.takeLaugh(() => true)).toBe(true);
  expect(santa.takeLaugh(() => true)).toBe(false);
  const crash = santa.claim();
  expect(crash?.reindeer).toHaveLength(4);
  expect(crash?.sleigh.distanceTo(crash.santa)).toBeGreaterThan(1);
  expect(scene.getObjectByName('santa-sleigh')).toBeUndefined();
  expect(santa.claim()).toBeUndefined();
  expect(santa.aimPoint(0, target)).toBe(false);
  expect(santaBonus).toBe(1000);
  santa.update(0, false, eye);
  expect(scene.getObjectByName('santa-sleigh')).toBeUndefined();
});

type SantaProbe = Window & { splatPlayed?: boolean; laughsPlayed?: number; santaCrash?: { visible: boolean; debris: number } };

test('hitting Santa destroys the whole sleigh, plays a splat, and adds 1,000 points', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 960, height: 680 });
  await page.addInitScript(() => {
    const probe = window as SantaProbe;
    probe.laughsPlayed = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const playback = play.call(this);
      if (/goat-splat-[1-6]\.mp3$/.test(this.src)) void playback.then(() => { probe.splatPlayed = true; }, () => {});
      if (this.src.endsWith('/audio/santa-laugh.mp3')) void playback.then(() => { probe.laughsPlayed!++; }, () => {});
      return playback;
    };
  });
  await page.route('**/src/santa-flyby.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll('11 + random() * 9', '.25') });
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    const lock = 'santaLocked = Math.hypot(x - px, y - py) < best;';
    const draw = 'renderer.render(scene, view);';
    const body = (await response.text()).replace(lock, `window.__santaAim = [x, y]; ${lock}`)
      .replace(draw, `window.santaCrash = { visible: Boolean(scene.getObjectByName('santa-sleigh')), debris: spray.count }; ${draw}`);
    await route.fulfill({ response, body });
  });
  await page.goto('/?range=4');
  await expect(page.locator('canvas')).toBeVisible();
  await page.keyboard.press('h');
  const laughs = () => page.evaluate(() => (window as SantaProbe).laughsPlayed);
  await expect.poll(laughs, { timeout: 35_000 }).toBe(1);
  const range = (await page.locator('#viewport').boundingBox())!;
  await expect(async () => {
    const point = await page.evaluate(() => (window as Window & { __santaAim?: [number, number] }).__santaAim);
    expect(point).toBeDefined();
    const [x, y] = point!;
    expect(x).toBeGreaterThan(range.width * .30);
    expect(x).toBeLessThan(range.width * .70);
    await page.mouse.move(range.x + x, range.y + y);
    await expect(page.locator('#target-label')).toContainText('SANTA', { timeout: 350 });
  }).toPass({ timeout: 35_000, intervals: [100, 220, 350] });
  await page.keyboard.press('Space');
  await expect(page.locator('#total-score')).toHaveText('1,000');
  await expect(page.locator('#toast')).toHaveText('SANTA BONUS · +1,000 PTS');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(page.locator('#shots')).toHaveText('01');
  await expect.poll(() => page.evaluate(() => (window as SantaProbe).santaCrash)).toEqual({ visible: false, debris: 326 });
  await expect.poll(() => page.evaluate(() => (window as SantaProbe).splatPlayed)).toBe(true);
  expect(await laughs()).toBe(1);
});
