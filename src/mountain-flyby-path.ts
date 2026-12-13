import * as T from 'three';
import { createBirdPath, type MountainElevation } from './ambient-birds';

export function createMountainFlybyPath(
  elevation: MountainElevation,
  height: (x: number, z: number) => number,
  random: () => number,
  viewpoint: T.Vector3,
  minAltitude: number,
  maxAltitude: number,
  speedFactor: number,
) {
  const path = createBirdPath(elevation, height, random, viewpoint);
  let ridge = elevation.floor;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    ridge = Math.max(ridge, height(T.MathUtils.lerp(path.start.x, path.end.x, t), T.MathUtils.lerp(path.start.z, path.end.z, t)));
  }
  // Keep the crossing below the top edge of the default view while clearing the ridge.
  const fraction = T.MathUtils.lerp(minAltitude, maxAltitude, random());
  const altitude = elevation.floor + (elevation.summit - elevation.floor) * fraction;
  path.start.y = path.end.y = Math.max(ridge + 3.1, altitude);
  path.duration *= speedFactor;
  return path;
}
