import type { Page } from '@playwright/test';

export const mainScript = '**/src/main.ts*';
type ProbeWindow = Window & { __goatAim?: Record<number, [number, number]> };

// Sample the projected models for browser tests without adding any in-game markers.
export async function installGoatAimProbe(page: Page, customize = (source: string) => source) {
  await page.route(mainScript, async route => {
    const response = await route.fetch();
    const source = customize(await response.text());
    const distance = 'const distance = Math.hypot(gx - px, gy - py);';
    const body = source.replace('let best = 34;', 'window.__goatAim = {}; let best = 34;')
      .replace(distance, `window.__goatAim[g.index + 1] = [gx, gy]; ${distance}`);
    await route.fulfill({ response, body, headers: { ...response.headers(), 'cache-control': 'no-store' } });
  });
}

export async function goatAimPoint(page: Page, index: number) {
  const handle = await page.waitForFunction(id => {
    const point = (window as ProbeWindow).__goatAim?.[id];
    if (!point) return undefined;
    const box = document.querySelector('#viewport')!.getBoundingClientRect();
    return { x: box.x + point[0], y: box.y + point[1] };
  }, index);
  const point = await handle.jsonValue();
  await handle.dispose();
  return point!;
}

export function goatOnScreen(page: Page, index: number) {
  return page.evaluate(id => Boolean((window as ProbeWindow).__goatAim?.[id]), index);
}

export async function aimAtGoat(page: Page, index: number) {
  const { x, y } = await goatAimPoint(page, index);
  await page.mouse.move(x, y);
}
