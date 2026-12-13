import * as T from 'three';
import { createBirdPath, type MountainElevation } from './ambient-birds';

export const santaBonus = 1000;
const surface = (color: string, glow = 0) => new T.MeshStandardMaterial({
  color, roughness: .8, flatShading: true, emissive: color, emissiveIntensity: glow,
});
const sleighRed = surface('#a7192d', .19), coat = surface('#e6303c', .24), gold = surface('#e9ad4d', .17);
const fur = surface('#fff1db', .22), skin = surface('#edb18b'), boots = surface('#24242c');
const leather = surface('#6d4031'), deerFur = surface('#936548'), antlers = surface('#c19b77');
const gift = surface('#39744f'), lead = surface('#ffd19b', .26);
const ball = new T.IcosahedronGeometry(1, 1), block = new T.BoxGeometry(1, 1, 1);
const tapered = new T.ConeGeometry(1, 1, 10);

function part(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh);
  return mesh;
}

function curve(points: number[][], radius: number) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z))), 22, radius, 6, false);
}

const runner = curve([[0, .22, -2.9], [0, .20, -.9], [0, .2, 1.5], [0, .36, 2.66], [0, .78, 3.02], [0, 1.1, 2.82]], .09);
const rim = curve([[0, 1.8, -2.45], [0, 1.46, -1.3], [0, 1.13, .8], [0, 1.54, 1.95], [0, 1.7, 2.1]], .075);
const antler = curve([[0, 0, 0], [0, .39, -.12], [.12, .67, -.35], [.19, .83, -.41]], .042);
const tine = curve([[0, .37, -.12], [.05, .61, .05], [.08, .69, .24]], .032);
const reins = [5.8, 10.8].map((z, row) => curve([[.64, 2.1, .8], [1.16, 1.9, z * .56], [1.45, 2.04 + row * .29, z + .76]], .032));
const sleighSide = new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(-2.55, 1.02), new T.Vector2(1.82, .98), new T.Vector2(2.16, 1.67),
  new T.Vector2(.94, 1.12), new T.Vector2(-.83, 1.35), new T.Vector2(-2.42, 1.88),
]), { depth: .10, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 });

function createSleigh() {
  const group = new T.Group(), runners: T.Group[][] = [], reindeer: T.Group[] = [];
  group.name = 'santa-sleigh';
  part(group, block, leather, 0, .97, -.3, 2.3, .26, 4.36);
  part(group, block, sleighRed, 0, 1.27, -2.45, 2.4, .86, .29);
  part(group, block, sleighRed, 0, 1.22, 1.78, 2.24, .48, .30);
  for (const side of [-1, 1]) {
    part(group, runner, gold, side * .96, 0, 0, 1, 1, 1);
    part(group, rim, gold, side * 1.18, 0, 0, 1, 1, 1);
    part(group, sleighSide, sleighRed, side * 1.18 - .05, 0, 0, 1, 1, 1).rotation.y = -Math.PI / 2;
    for (const z of [-1.38, 1.36]) part(group, block, gold, side * .96, .56, z, .12, .76, .12).rotation.x = .15;
  }
  part(group, ball, leather, -.48, 1.68, -1.73, .71, .60, .63);
  part(group, block, gift, .48, 1.53, -1.63, .68, .70, .65).rotation.y = -.18;
  part(group, block, gold, .48, 1.9, -1.63, .12, .065, .72).rotation.y = -.18;
  part(group, ball, coat, 0, 2.0, .01, .73, .74, .55);
  part(group, block, boots, 0, 1.75, .02, 1.22, .17, .95);
  part(group, block, gold, 0, 1.75, .51, .28, .23, .07);
  part(group, ball, skin, 0, 2.82, .16, .41, .46, .39);
  part(group, ball, fur, 0, 2.63, .43, .40, .36, .25);
  part(group, ball, fur, 0, 3.10, .10, .46, .13, .43);
  part(group, tapered, coat, .09, 3.39, .09, .44, .69, .42).rotation.z = -.33;
  part(group, ball, fur, .21, 3.74, .1, .15, .15, .15);
  part(group, ball, skin, 0, 2.81, .53, .113, .104, .10);
  for (const side of [-1, 1]) {
    part(group, ball, coat, side * .64, 2.13, .4, .235, .24, .54).rotation.x = -.33;
    part(group, ball, boots, side * .64, 2.09, .88, .13, .13, .17);
    part(group, ball, boots, side * .096, 2.93, .508, .035, .032, .028);
  }
  for (let row = 0; row < 2; row++) for (const side of [-1, 1]) {
    const x = side * 1.45, z = 5.8 + row * 5;
    const deer = new T.Group(), legs: T.Group[] = [];
    deer.position.set(x, .86 + row * .29, z); group.add(deer); runners.push(legs); reindeer.push(deer);
    part(deer, ball, deerFur, 0, .7, 0, .48, .54, 1.03);
    part(deer, ball, deerFur, 0, 1.1, .68, .32, .61, .34).rotation.x = -.36;
    part(deer, ball, leather, 0, 1.53, .96, .29, .30, .45);
    part(deer, ball, row === 1 && side > 0 ? coat : boots, 0, 1.42, 1.33, .13, .11, .13);
    part(deer, ball, fur, 0, .78, -.95, .19, .21, .20);
    for (const s of [-1, 1]) {
      part(deer, ball, leather, s * .30, 1.73, .79, .17, .10, .25).rotation.y = s * .38;
      part(deer, antler, antlers, s * .22, 1.77, .83, s, 1, 1);
      part(deer, tine, antlers, s * .22, 1.77, .83, s, 1, 1);
      for (const legZ of [-.67, .63]) {
        const leg = new T.Group(); leg.position.set(s * .27, .42, legZ); deer.add(leg); legs.push(leg);
        part(leg, block, deerFur, 0, -.33, 0, .13, .69, .15);
        part(leg, block, boots, 0, -.65, .05, .16, .16, .19);
      }
    }
    part(group, reins[row], lead, 0, 0, 0, side, 1, 1);
  }
  return { group, runners, reindeer };
}

type SantaCrossing = ReturnType<typeof createSleigh> & {
  path: ReturnType<typeof createBirdPath>; offset: T.Vector3; time: number; laughed: boolean;
};

export function createSantaFlyby(scene: T.Scene, elevation: MountainElevation, height: (x: number, z: number) => number, random = Math.random) {
  let crossing: SantaCrossing | undefined;
  let untilSanta = 11 + random() * 9;
  const laughPoint = new T.Vector3();

  function reset() {
    if (crossing) scene.remove(crossing.group);
    crossing = undefined;
    untilSanta = 11 + random() * 9;
  }

  function update(dt: number, snowy: boolean, viewpoint: T.Vector3) {
    if (!snowy) { if (crossing) reset(); return; }
    if (!crossing) {
      untilSanta -= dt;
      if (untilSanta > 0) return;
      const path = createBirdPath(elevation, height, random, viewpoint);
      let ridge = elevation.floor;
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        ridge = Math.max(ridge, height(T.MathUtils.lerp(path.start.x, path.end.x, t), T.MathUtils.lerp(path.start.z, path.end.z, t)));
      }
      // Fly in front of the upper slopes, not above the top edge of the default view.
      const altitude = elevation.floor + (elevation.summit - elevation.floor) * (.81 + random() * .11);
      path.start.y = path.end.y = Math.max(ridge + 3.1, altitude);
      path.duration *= .88;
      const rig = createSleigh();
      rig.group.position.lerpVectors(path.start, path.end, .10);
      rig.group.lookAt(path.end);
      const offset = new T.Vector3(0, 2.53, .19).applyQuaternion(rig.group.quaternion);
      crossing = { ...rig, path, offset, time: path.duration * .10, laughed: false };
      scene.add(rig.group);
    }
    const ride = crossing;
    ride.time += dt;
    if (ride.time >= ride.path.duration) {
      reset(); untilSanta = 21 + random() * 16;
      return;
    }
    ride.group.position.lerpVectors(ride.path.start, ride.path.end, ride.time / ride.path.duration);
    ride.runners.forEach((legs, i) => legs.forEach((leg, j) => {
      leg.rotation.x = .31 * Math.sin(ride.time * 12 + i * .85 + (j === 0 || j === 3 ? 0 : Math.PI));
    }));
  }

  function aimPoint(elapsed: number, out: T.Vector3) {
    if (!crossing) return false;
    const ride = crossing;
    out.lerpVectors(ride.path.start, ride.path.end, Math.min(1, (ride.time + elapsed) / ride.path.duration)).add(ride.offset);
    return true;
  }

  function takeLaugh(inView: (point: T.Vector3) => boolean) {
    if (!crossing || crossing.laughed || !aimPoint(0, laughPoint) || !inView(laughPoint)) return false;
    crossing.laughed = true;
    return true;
  }

  function claim() {
    if (!crossing) return undefined;
    const ride = crossing;
    const santa = ride.group.position.clone().add(ride.offset);
    const sleigh = ride.group.localToWorld(new T.Vector3(0, 1, -.45));
    const reindeer = ride.reindeer.map(deer => deer.localToWorld(new T.Vector3(0, .78, .1)));
    const drift = new T.Vector3().subVectors(ride.path.end, ride.path.start).divideScalar(ride.path.duration);
    scene.remove(ride.group);
    crossing = undefined;
    untilSanta = 21 + random() * 16;
    return { santa, sleigh, reindeer, drift };
  }

  return { update, aimPoint, takeLaugh, claim, reset };
}
