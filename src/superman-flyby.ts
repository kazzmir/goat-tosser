import * as T from 'three';
import type { MountainElevation } from './ambient-birds';
import { createMountainFlybyPath } from './mountain-flyby-path';

export const supermanBonus = 1500;
const material = (color: string, emissiveIntensity = .13) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity, roughness: .8, flatShading: true });
const blue = material('#155bcc'), red = material('#d22032', .28), gold = material('#ffca41', .30);
const skin = material('#eeb994'), hair = material('#222437'), pupil = material('#19283f');
const capeMaterial = red.clone(); capeMaterial.side = T.DoubleSide;
const orb = new T.IcosahedronGeometry(1, 1), block = new T.BoxGeometry(1, 1, 1);
const shield = new T.ShapeGeometry(new T.Shape([
  new T.Vector2(-.25, .18), new T.Vector2(.25, .18), new T.Vector2(.33, .03),
  new T.Vector2(0, -.25), new T.Vector2(-.33, .03),
]));

function supermanModel() {
  const group = new T.Group();
  group.name = 'superman-flyby';
  group.scale.setScalar(1.65);
  function piece(geometry: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); group.add(mesh);
    return mesh;
  }
  piece(orb, blue, 0, 0, .03, .54, .29, .79);
  piece(orb, red, 0, -.04, -.58, .43, .25, .32);
  piece(block, gold, 0, -.005, -.47, .82, .46, .10);
  piece(orb, skin, 0, 0, .83, .205, .218, .267);
  piece(orb, hair, 0, .139, .812, .21, .125, .229);
  piece(orb, hair, -.074, .076, 1.02, .075, .07, .068);
  for (const side of [-1, 1]) {
    const z = side > 0 ? .87 : .58;
    piece(orb, blue, side * .48, .02, z, .168, .171, side > 0 ? .64 : .42).rotation.y = side * -.24;
    piece(orb, skin, side * .35, -.015, side > 0 ? 1.47 : .99, .124, .105, .163);
    piece(orb, blue, side * .23, -.043, -1.02, .178, .17, .46).rotation.y = side * -.14;
    piece(orb, red, side * .29, -.026, -1.58, .16, .156, .38).rotation.y = side * -.11;
    piece(orb, pupil, side * .086, .006, 1.067, .025, .020, .022);
  }
  piece(shield, gold, 0, -.279, .38, .9, .9, 1).rotation.x = Math.PI * .5;
  piece(block, red, 0, -.291, .37, .30, .02, .064).rotation.y = -.40;

  const strips = 13, lanes = 7;
  const capeGeometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array((strips + 1) * (lanes + 1) * 3), 3).setUsage(T.DynamicDrawUsage);
  const faces: number[] = [];
  for (let i = 0; i < strips; i++) for (let j = 0; j < lanes; j++) {
    const a = i * (lanes + 1) + j, b = a + lanes + 1;
    faces.push(a, a + 1, b, a + 1, b + 1, b);
  }
  capeGeometry.setAttribute('position', vertices);
  capeGeometry.setIndex(faces);
  const cape = new T.Mesh(capeGeometry, capeMaterial);
  cape.frustumCulled = false;
  group.add(cape);
  function ripple(time: number) {
    for (let i = 0; i <= strips; i++) for (let j = 0; j <= lanes; j++) {
      const t = i / strips, s = 2 * j / lanes - 1;
      const flutter = Math.sin(time * 12 - t * 8 + s * 2) * .19 * t;
      vertices.setXYZ(i * (lanes + 1) + j, s * (.43 + .24 * t), .25 + .19 * t + flutter, .55 - t * (3.01 - Math.abs(s) * .16));
    }
    vertices.needsUpdate = true;
    capeGeometry.computeVertexNormals();
  }
  ripple(0);
  return { group, ripple, dispose: () => capeGeometry.dispose() };
}

type Crossing = ReturnType<typeof supermanModel> & { path: ReturnType<typeof createMountainFlybyPath>; time: number };

export function createSupermanFlyby(scene: T.Scene, elevation: MountainElevation, height: (x: number, z: number) => number, random = Math.random) {
  let crossing: Crossing | undefined;
  let untilSuperman = 13 + random() * 9;
  function remove() {
    if (!crossing) return;
    scene.remove(crossing.group);
    crossing.dispose();
    crossing = undefined;
  }
  function reset() {
    remove();
    untilSuperman = 13 + random() * 9;
  }
  function update(dt: number, enabled: boolean, viewpoint: T.Vector3) {
    if (!enabled) { if (crossing) reset(); return; }
    if (!crossing) {
      untilSuperman -= dt;
      if (untilSuperman > 0) return;
      const path = createMountainFlybyPath(elevation, height, random, viewpoint, .74, .87, .69);
      const rig = supermanModel();
      rig.group.position.lerpVectors(path.start, path.end, .10);
      rig.group.lookAt(path.end);
      crossing = { ...rig, path, time: path.duration * .10 };
      scene.add(rig.group);
    }
    crossing.time += dt;
    if (crossing.time >= crossing.path.duration) {
      remove(); untilSuperman = 22 + random() * 17;
      return;
    }
    const { group, path, time } = crossing;
    group.position.lerpVectors(path.start, path.end, time / path.duration);
    crossing.ripple(time);
  }
  function aimPoint(elapsed: number, out: T.Vector3) {
    if (!crossing) return false;
    const { path, time } = crossing;
    out.lerpVectors(path.start, path.end, Math.min(1, (time + elapsed) / path.duration));
    return true;
  }
  function claim() {
    if (!crossing) return undefined;
    const { path, group } = crossing;
    const point = group.position.clone();
    const drift = new T.Vector3().subVectors(path.end, path.start).divideScalar(path.duration);
    remove(); untilSuperman = 22 + random() * 17;
    return { point, drift };
  }
  return { update, aimPoint, claim, reset };
}
