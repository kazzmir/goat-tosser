import { expect, test } from '@playwright/test';
import { Scene, Vector3 } from 'three';
import { createAmbientBirds, createBirdPath } from '../src/ambient-birds';
import { height, landscape, random } from '../src/world';

test('bird paths arrive from all directions, favor the upper mountain, and clear the terrain', () => {
  const rng = random(392);
  const elevation = landscape(new Scene());
  const relief = elevation.summit - elevation.floor;
  const quadrants = new Set<string>();
  let upper = 0, above = 0;
  for (let i = 0; i < 120; i++) {
    const { start, end } = createBirdPath(elevation, height, rng);
    quadrants.add(`${Math.sign(start.x)},${Math.sign(start.z)}`);
    const relativeAltitude = ((start.y + end.y) * .5 - elevation.floor) / relief;
    if (relativeAltitude >= .70) upper++;
    if (relativeAltitude > 1) above++;
    expect(Math.max(start.y, end.y)).toBeLessThanOrEqual(elevation.summit + relief * .10);
    for (let j = 0; j <= 48; j++) {
      const point = start.clone().lerp(end, j / 48);
      expect(point.y).toBeGreaterThan(height(point.x, point.z));
    }
  }
  expect(quadrants.size).toBe(4);
  expect(upper).toBeGreaterThan(100);
  expect(above).toBeGreaterThan(0);
});

test('ambient birds fly straight and are removed at the end of their crossing', () => {
  const scene = new Scene();
  const birds = createAmbientBirds(scene, { floor: 0, summit: 60 }, () => 0, random(91));
  const eye = new Vector3(20, 50, 180);
  const initial = [...scene.children];
  expect(initial).toHaveLength(3);
  const bird = initial[0], start = bird.position.clone();
  birds.update(.2, eye);
  const step = bird.position.clone().sub(start);
  birds.update(.2, eye);
  expect(step.length()).toBeGreaterThan(3);
  expect(bird.position.distanceTo(start.addScaledVector(step, 2))).toBeLessThan(1e-9);
  birds.update(16, eye);
  for (const flownAway of initial) expect(flownAway.parent).toBeNull();
  expect(scene.children.some(child => child.name === 'ambient-bird')).toBe(true);
});
