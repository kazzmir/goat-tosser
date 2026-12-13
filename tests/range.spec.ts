import { expect, test } from '@playwright/test';

test('score a toss, miss without changing the score, then restock', async ({ page }) => {
  test.setTimeout(65_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const target = page.locator('.marker[data-goat="2"]');
  await expect(target).toBeVisible();
  await expect(target).toBeEmpty();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 6);
  await expect(page.locator('#target-label')).toContainText('G-02');
  await page.keyboard.press('Space');
  await expect(page.locator('#shots')).toHaveText('01');
  await expect(page.locator('#status')).toContainText('GOAT AIRBORNE');
  const liveScore = page.locator('#fall-score'), lastScore = page.locator('#landed-score');
  await expect(liveScore).toBeVisible();
  await expect(liveScore).toHaveText('+0');
  await expect(lastScore).toHaveText('—');
  await expect(liveScore).toHaveText(/^\+[1-9]\d*$/);
  const airbornePoints = Number(await liveScore.textContent());
  await expect(page.locator('#tosses')).toHaveText('01');
  await expect(target).toBeHidden();
  await expect(liveScore).toBeHidden();
  const points = Number(await lastScore.textContent());
  const total = page.locator('.stats #total-score');
  expect(points).toBeGreaterThan(airbornePoints);
  await expect(total).toHaveText(String(points));
  const reveal = page.locator('#score-reveal');
  await expect(reveal).toBeVisible();
  await expect(reveal.locator('.score-reveal-number')).toHaveText(String(points));
  await expect(reveal).toBeHidden();
  await expect(page.locator('#score-distance')).toHaveText(`${(points / 10).toFixed(1)} M FALL`);
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  await page.mouse.click(1050, 106);
  await expect(page.locator('#toast')).toContainText('FLEW PAST THE RANGE');
  await expect(page.locator('#status')).toContainText('RECALLING HAWK');
  await expect(page.locator('#status')).toHaveText('HAWK READY');
  await expect(page.locator('#shots')).toHaveText('02');
  await expect(page.locator('#tosses')).toHaveText('01');
  await expect(lastScore).toHaveText(String(points));
  await expect(total).toHaveText(String(points));
  const nextTarget = page.locator('.marker[data-goat="5"]');
  await expect(nextTarget).toBeVisible();
  const nextBox = (await nextTarget.boundingBox())!;
  await page.mouse.move(nextBox.x + nextBox.width / 2, nextBox.y + nextBox.height + 6);
  await expect(page.locator('#target-label')).toContainText('G-05');
  await page.keyboard.press('Space');
  await expect(page.locator('#tosses')).toHaveText('02');
  const nextPoints = Number(await lastScore.textContent());
  expect(nextPoints).toBeGreaterThan(0);
  await expect(total).toHaveText((points + nextPoints).toLocaleString('en-US'));
  await page.getByRole('button', { name: 'Reset range' }).click();
  await expect(lastScore).toHaveText('—');
  await expect(total).toHaveText('0');
  await expect(page.locator('#tosses')).toHaveText('00');
  await expect(page.locator('#shots')).toHaveText('00');
  await expect(target).toBeVisible();
});

test('only scores above half the maximum stamp each digit', async ({ page }) => {
  await page.goto('/');
  const details = await page.evaluate(async () => {
    const modulePath = '/src/score-reveal.ts';
    const { createScoreReveal } = await import(modulePath);
    const panel = document.querySelector('#score-reveal')!.cloneNode(true) as HTMLElement;
    panel.id = 'stamp-example';
    document.querySelector('#range')!.append(panel);
    const reveal = createScoreReveal(panel);
    reveal.show(250, 500);
    const number = panel.querySelector('.score-reveal-number')!;
    const regularSize = parseFloat(getComputedStyle(number).fontSize);
    const regularDigits = number.childElementCount;
    reveal.show(251, 500);
    const stampDelays = Array.from(number.children, digit => getComputedStyle(digit).animationDelay);
    return {
      regularDigits, stampDelays,
      larger: parseFloat(getComputedStyle(number).fontSize) > regularSize,
      fadeDelay: getComputedStyle(panel).animationDelay,
    };
  });
  expect(details).toEqual({ regularDigits: 0, stampDelays: ['0s', '0.075s', '0.15s'], larger: true, fadeDelay: '1s' });
  await expect(page.locator('#stamp-example')).toBeHidden();
});

test('a mountain collision recalls the hawk even if the player orbits', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.marker[data-goat="2"]')).toBeVisible();
  await page.mouse.click(650, 310);
  await expect(page.locator('#toast')).toContainText('HIT THE MOUNTAIN');
  await expect(page.locator('#status')).toContainText('RECALLING HAWK');
  await page.getByRole('button', { name: 'Orbit right' }).click();
  await expect(page.locator('#status')).toContainText('HAWK READY');
  await expect(page.locator('#tosses')).toHaveText('00');
});

test('orbit, open the flight manual and toggle sound', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Orbit right' }).click();
  await expect(page.locator('#bearing')).toHaveText('029°');
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Enable sound' }).click();
  await expect(page.getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'true');
});

test('the idle hawk scans the mountain, blinks, and moves its beak', async ({ page }) => {
  await page.goto('/');
  const pose = await page.evaluate(async () => {
    const modulePath = '/src/idle-hawk.ts';
    const { createIdleHawk } = await import(modulePath);
    const hawk = createIdleHawk();
    const head = hawk.group.getObjectByName('head');
    const eye = head.getObjectByName('eye-aperture');
    const jaw = head.getObjectByName('lower-beak-hinge');
    hawk.update(0);
    const restingJaw = jaw.rotation.x;
    const restingPitch = head.rotation.x;
    const angle = () => (hawk.group.rotation.y + head.rotation.y) * 180 / Math.PI;
    const startAngle = angle();
    hawk.update(2.685);
    const closed = eye.scale.y;
    hawk.update(.1);
    const reopened = eye.scale.y;
    hawk.update(1.95);
    const openJaw = jaw.rotation.x;
    hawk.update(1.09);
    const closedJaw = jaw.rotation.x;
    const raisedPitch = head.rotation.x;
    hawk.update(.9);
    const loweredPitch = head.rotation.x;
    const sweep = Array.from({ length: 112 }, () => { hawk.update(.25); return angle(); });
    return {
      closed, reopened, restingPitch, raisedPitch, loweredPitch, restingJaw, openJaw, closedJaw,
      startAngle, minAngle: Math.min(...sweep), maxAngle: Math.max(...sweep),
      surfaceVertices: head.children[0].geometry.attributes.position.count,
    };
  });
  expect(pose.surfaceVertices).toBeGreaterThan(3_000);
  expect(pose.closed).toBeLessThan(.1);
  expect(pose.reopened).toBe(1);
  expect(pose.raisedPitch).toBeLessThan(pose.restingPitch - .2);
  expect(pose.loweredPitch).toBeCloseTo(pose.restingPitch, 1);
  expect(pose.restingJaw).toBe(0);
  expect(pose.openJaw).toBeGreaterThan(.4);
  expect(pose.closedJaw).toBe(0);
  expect(pose.startAngle).toBeCloseTo(200);
  expect(pose.minAngle).toBeCloseTo(170, 1);
  expect(pose.maxAngle).toBeCloseTo(220, 1);
});

test.describe('touchscreen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('tap to aim without firing, then tap again to launch', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Launch hawk' })).toHaveCount(0);
    const target = page.locator('.marker[data-goat="5"]');
    await expect(target).toBeVisible();
    const box = (await target.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height + 6);
    await expect(page.locator('#target-label')).toContainText('G-05');
    await expect(page.locator('#shots')).toHaveText('00');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height + 6);
    await expect(page.locator('#shots')).toHaveText('01');
    await expect(page.locator('#tosses')).toHaveText('01');
  });
});
