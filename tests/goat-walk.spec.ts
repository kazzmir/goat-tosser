import { expect, test } from '@playwright/test';
import { Scene, Vector3 } from 'three';
import { createGoatWalk } from '../src/goat-walk';
import { height, landscape } from '../src/world';

const summit = new Vector3(5, 50, -8);
const ground = (x: number, z: number) => Math.max(0, 50 - 2 * Math.hypot(x - summit.x, z - summit.z));
const options = { angle: .2, radius: 43, angularSpeed: .052, sway: 2, offset: .6, floor: 0, summit };

function sample(firstSummit: boolean) {
  const walk = createGoatWalk({ ...options, firstSummit }, ground, () => .5);
  return Array.from({ length: 241 }, (_, i) => walk(i / 4, new Vector3()));
}

test('ordinary excursions climb from the foothills to at least 20% of the mountain', () => {
  const points = sample(false);
  const highest = Math.max(...points.map(point => point.y));
  expect(points[0].y).toBe(0);
  expect(highest).toBeGreaterThanOrEqual(summit.y * .2);
  expect(highest).toBeLessThan(summit.y);
  expect(points[240].y).toBe(0);
  for (const point of points) expect(point.y).toBeCloseTo(ground(point.x, point.z), 8);
});

test('summit excursions reach the exact peak, pause, and walk back down', () => {
  const points = sample(true);
  const onSummit = points.filter(point => point.distanceTo(summit) < 1e-8);
  expect(onSummit.length).toBeGreaterThan(12);
  expect(points[240].y).toBe(0);
  for (let i = 1; i < points.length; i++) expect(points[i].distanceTo(points[i - 1])).toBeLessThan(5);
});

test('range terrain exposes a walkable point at its maximum height', () => {
  for (const range of [1, 2, 3]) {
    const elevation = landscape(new Scene(), range);
    expect(height(elevation.summitPoint.x, elevation.summitPoint.z)).toBeCloseTo(elevation.summit, 3);
  }
});
