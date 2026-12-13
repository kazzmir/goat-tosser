import * as T from 'three';
import type { GoatProfile } from './goat-physics';
import type { HawkAppearance } from './hawks';

export function random(seed: number) {
  return () => {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed);
    n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n;
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

const alpinePeaks = [
  [-7, -6, 53, 48, 47], [15, -9, 40, 43, 43], [-23, -13, 30, 34, 39],
  [29, -3, 25, 34, 37], [-30, 8, 19, 31, 31], [7, 20, 24, 42, 32],
];
const dividePeaks = [
  [-16, -8, 49, 43, 44], [15, -13, 51, 45, 46], [-33, -6, 26, 32, 38],
  [30, 7, 29, 34, 36], [-13, 19, 23, 36, 33], [13, 20, 19, 37, 30],
];
let peaks = alpinePeaks;

function peaksForRange(rangeNumber: number) {
  const base = rangeNumber % 2 ? alpinePeaks : dividePeaks;
  if (rangeNumber <= 2) return base;
  const rng = random(Math.imul(rangeNumber, 8731));
  return base.map(([x, z, elevation, sx, sz]) => [
    x + (rng() - .5) * 12, z + (rng() - .5) * 12, elevation * (.91 + rng() * .19),
    sx * (.88 + rng() * .24), sz * (.88 + rng() * .24),
  ]);
}

function rawHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  let hill = 0;
  for (const [px, pz, h, sx, sz] of peaks) {
    const dx = (x - px) / sx, dz = (z - pz) / sz;
    const a = Math.atan2(dz, dx);
    const ridges = 1 + .10 * Math.cos(a * 3 + px) + .12 * Math.sin(a * 5 + pz) + .065 * Math.cos(a * 9);
    hill = Math.max(hill, h * Math.max(0, 1 - Math.hypot(dx, dz) * ridges) ** 1.26);
  }
  const detail = Math.sin(x * .24 + z * .35) * Math.cos(z * .22 - x * .19) * 2.1
    + Math.sin(x * .64 - z * .51) * Math.cos(z * .61 + x * .41) * .48;
  const envelope = T.MathUtils.smoothstep(83 - r, 0, 52);
  return hill + detail * envelope + (1.4 * Math.cos(x * .075 - z * .12) + 1.1) * envelope - 1.5;
}

const rock = new T.Color('#747365');
const rockShade = new T.Color('#474d49');
const grass = new T.Color('#586741');
const meadow = new T.Color('#849061');
const foot = new T.Color('#465849');
const snow = new T.Color('#e1e5ce');
const ice = new T.Color('#abb9b1');

const count = 73, step = 2.55;
const cells: T.Vector3[][][] = [];
export const terrainWidthScale = 1.20;
const terrainHeightScale = 1.25;

export function height(x: number, z: number) {
  return localHeight(x / terrainWidthScale, z / terrainWidthScale) * terrainHeightScale;
}

// The same triangles drive rendering, hoof placement and terrain collisions.
function localHeight(x: number, z: number) {
  const u = Math.floor(x / step + count / 2), v = Math.floor(z / step + count / 2);
  for (let j = Math.max(0, v - 1); j < Math.min(count, v + 2); j++) {
    for (let i = Math.max(0, u - 1); i < Math.min(count, u + 2); i++) {
      const tris = cells[j]?.[i];
      if (!tris) continue;
      for (let k = 0; k < tris.length; k += 3) {
        const a = tris[k], b = tris[k + 1], c = tris[k + 2];
        const bx = b.x - a.x, bz = b.z - a.z, cx = c.x - a.x, cz = c.z - a.z;
        const dx = x - a.x, dz = z - a.z, det = bx * cz - bz * cx;
        const s = (dx * cz - dz * cx) / det, t = (bx * dz - bz * dx) / det;
        if (s >= -1e-7 && t >= -1e-7 && s + t <= 1 + 1e-7) return a.y + s * (b.y - a.y) + t * (c.y - a.y);
      }
    }
  }
  return rawHeight(x, z);
}

function mountain(rangeNumber: number) {
  const rng = random(2190 + Math.imul(rangeNumber - 1, 947));
  const grid: T.Vector3[][] = [], positions: number[] = [], colors: number[] = [], winterColors: number[] = [];
  const powder = new T.Color('#e0ecf6'), packed = new T.Color('#8da4b9');
  const granite = rangeNumber % 2 === 0;
  const stone = granite ? new T.Color('#6d7b82') : rock;
  const deepStone = granite ? new T.Color('#444e58') : rockShade;
  const groundCover = granite ? new T.Color('#506452') : grass;
  const brightCover = granite ? new T.Color('#788b71') : meadow;
  for (let j = 0; j <= count; j++) {
    grid[j] = [];
    for (let i = 0; i <= count; i++) {
      const x = (i - count / 2) * step + (rng() - .5) * 1.7;
      const z = (j - count / 2) * step + (rng() - .5) * 1.7;
      grid[j][i] = new T.Vector3(x, rawHeight(x, z), z);
    }
  }
  const ab = new T.Vector3(), ac = new T.Vector3(), normal = new T.Vector3();
  function triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3) {
    const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
    if (Math.hypot(x, z) > 89 + Math.sin(x * .12) * 5) return;
    const up = normal.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).normalize().y;
    const pattern = .5 + .5 * Math.cos(x * .38 + z * .16 + Math.sin(z * .55));
    const alpineLine = 25 + 4 * Math.sin(x * .25) + 3 * Math.sin(z * .42 + x * .28);
    const snowLine = 32 + 4 * Math.sin(x * .39 + z * .14) + 2 * Math.cos(z * .55);
    const color = groundCover.clone().lerp(brightCover, pattern * .70);
    if (y < 6) color.lerp(foot, .65 - y * .05);
    if (y > alpineLine || (up < .73 && y > 8)) color.copy(deepStone).lerp(stone, pattern * .8 + .10);
    if (y > snowLine && (up > .66 || y > 44)) color.copy(ice).lerp(snow, .45 + .55 * pattern);
    const tone = .88 + rng() * .24;
    color.multiplyScalar(tone);
    const coverage = (.56 + .44 * T.MathUtils.smoothstep(y, 0, 18)) * (.12 + .88 * T.MathUtils.smoothstep(up, .43, .86));
    const winter = color.clone().lerp(packed, .22).lerp(packed.clone().lerp(powder, .55 + .42 * pattern).multiplyScalar(tone), coverage);
    for (const v of [a, b, c]) {
      positions.push(v.x, v.y, v.z);
      const alpha = 1 - T.MathUtils.smoothstep(Math.hypot(v.x, v.z), 68, 87);
      colors.push(color.r, color.g, color.b, alpha);
      winterColors.push(winter.r, winter.g, winter.b, alpha);
    }
  }
  for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
    const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
    cells[j] ??= [];
    const verts = rng() < .5 ? [a, c, b, b, c, d] : [a, c, d, a, d, b];
    cells[j][i] = verts;
    triangle(verts[0], verts[1], verts[2]); triangle(verts[3], verts[4], verts[5]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  const regular = new T.Float32BufferAttribute(colors, 4), winter = new T.Float32BufferAttribute(winterColors, 4);
  geo.setAttribute('color', regular);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, alphaTest: .02 }));
  mesh.name = 'mountain-surface';
  mesh.receiveShadow = true;
  // Fill opaque terrain depth first, then blend only its soft outer edge.
  const depth = new T.Mesh(geo, mesh.material.clone());
  depth.material.transparent = false;
  depth.material.colorWrite = false;
  depth.material.alphaTest = .99;
  mesh.add(depth);
  mesh.renderOrder = -1;
  return { mesh, setSnow: (enabled: boolean) => geo.setAttribute('color', enabled ? winter : regular) };
}

const flat = (color: string) => new T.MeshStandardMaterial({ color, flatShading: true, roughness: 1 });
const foliageMat = flat('#ffffff');
const transform = new T.Object3D();

function scatter(scene: T.Group, rangeNumber: number) {
  const rng = random(87 + Math.imul(rangeNumber - 1, 241));
  const trees: { x: number; y: number; z: number; s: number; angle: number; color: T.Color }[] = [];
  for (let i = 0; i < 2300; i++) {
    const a = rng() * Math.PI * 2, r = 24 + rng() * 57;
    const x = Math.sin(a) * r, z = Math.cos(a) * r, y = localHeight(x, z);
    const sl = Math.hypot(localHeight(x + 1, z) - y, localHeight(x, z + 1) - y);
    const patch = .5 + .5 * Math.sin(x * .162 + Math.cos(z * .195) * 2.4) * Math.cos(z * .125);
    if (y > 15 || sl > .85 || rng() > patch ** 2 * .66 || (r < 31 && y > 8) || r > 72 + rng() * 4) continue;
    const s = .65 + rng() ** 1.4 * 1.2;
    trees.push({ x, y, z, s, angle: rng() * 6.28, color: new T.Color('#273d2c').lerp(new T.Color('#4a6345'), rng()) });
  }
  const cone = new T.ConeGeometry(1, 1, 5);
  const trunk = new T.InstancedMesh(new T.CylinderGeometry(.11, .18, 2.4, 5), flat('#564c38'), trees.length);
  const pine = new T.InstancedMesh(cone, foliageMat, trees.length * 3);
  trees.forEach(({ x, y, z, s, angle, color }, i) => {
    transform.position.set(x, y + .9 * s, z);
    transform.rotation.set(0, angle, 0);
    transform.scale.setScalar(s);
    transform.updateMatrix();
    trunk.setMatrixAt(i, transform.matrix);
    for (let j = 0; j < 3; j++) {
      const w = (1.02 - j * .21) * s;
      transform.position.y = y + (1.54 + .68 * j) * s;
      transform.scale.set(w, (1.8 - j * .15) * s, w);
      transform.updateMatrix();
      const index = i * 3 + j;
      pine.setMatrixAt(index, transform.matrix);
      pine.setColorAt(index, color.clone().multiplyScalar(.86 + j * .11));
    }
  });
  scene.add(trunk, pine);
  const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), flat('#ffffff'), 220);
  for (let i = 0; i < rocks.count; i++) {
    const a = rng() * Math.PI * 2, r = 5 + rng() * 73;
    const x = Math.sin(a) * r, z = Math.cos(a) * r, y = localHeight(x, z);
    const s = .13 + rng() ** 3 * .84;
    transform.position.set(x, y - .30 * s, z);
    transform.rotation.set(rng(), rng() * 6, rng());
    transform.scale.set(s * (1.2 + rng()), s * (.55 + rng() * .45), s);
    transform.updateMatrix();
    rocks.setMatrixAt(i, transform.matrix);
    rocks.setColorAt(i, (y > 34 ? ice : rockShade).clone().lerp(rock, rng() * .65));
  }
  scene.add(rocks);
  const frost = new T.Color('#b5cbda');
  const tint = new T.Color();
  return (snowy: boolean) => {
    trees.forEach(({ color }, i) => {
      for (let tier = 0; tier < 3; tier++) {
        tint.copy(color).multiplyScalar(.86 + tier * .11);
        if (snowy) tint.lerp(frost, .17 + tier * .27);
        pine.setColorAt(i * 3 + tier, tint);
      }
    });
    if (pine.instanceColor) pine.instanceColor.needsUpdate = true;
  };
}

export function landscape(scene: T.Scene, rangeNumber = 1) {
  peaks = peaksForRange(rangeNumber);
  const dayFog = rangeNumber % 2 ? '#a3aa8e' : '#a0aeb1';
  const fog = new T.FogExp2(dayFog, .0025);
  scene.fog = fog;
  const hemi = new T.HemisphereLight('#e6f2e5', '#535849', 2.05);
  const sun = new T.DirectionalLight('#ffe2aa', 2.5);
  sun.name = 'sunlight';
  const sunOffset = new T.Vector3(-47, 67, 34).normalize().multiplyScalar(110);
  sun.position.copy(sunOffset);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 235 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0001;
  sun.shadow.normalBias = .035;
  const rim = new T.DirectionalLight('#b8d7cf', .65);
  rim.position.set(40, 28, -46);
  const terrain = new T.Group();
  terrain.scale.set(terrainWidthScale, terrainHeightScale, terrainWidthScale);
  const ground = mountain(rangeNumber), surface = ground.mesh;
  terrain.add(surface);
  const frostTrees = scatter(terrain, rangeNumber);
  scene.add(hemi, sun, sun.target, rim, terrain);
  surface.geometry.computeBoundingBox();
  const bounds = surface.geometry.boundingBox!;
  const vertices = surface.geometry.getAttribute('position');
  const summitPoint = new T.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getY(i) === bounds.max.y) {
      summitPoint.set(vertices.getX(i) * terrainWidthScale, bounds.max.y * terrainHeightScale, vertices.getZ(i) * terrainWidthScale);
      break;
    }
  }
  let night = false, snowy = false;
  function refreshLighting() {
    hemi.intensity = night ? .12 : snowy ? 2.1 : 2.05;
    hemi.color.set(night ? '#729dca' : snowy ? '#dbeafb' : '#e6f2e5');
    hemi.groundColor.set(night ? '#333c54' : snowy ? '#8290a0' : '#535849');
    sun.intensity = night ? .06 : snowy ? 1.15 : 2.5;
    sun.color.set(night ? '#99b9ff' : snowy ? '#e5eaf3' : '#ffe2aa');
    rim.intensity = night ? .15 : .65;
    rim.color.set(night ? '#829dc9' : '#b8d7cf');
    fog.color.set(night ? '#1a2839' : snowy ? '#aabac8' : dayFog);
    fog.density = snowy ? .0037 : .0025;
  }
  function setNight(enabled: boolean) {
    night = enabled; sun.castShadow = !enabled; refreshLighting();
  }
  function focusSunShadow(point: T.Vector3, other?: T.Vector3) {
    // Follow both casters during a toss without changing the direction of sunlight.
    sun.target.position.copy(point);
    if (other) sun.target.position.lerp(other, .5);
    sun.position.copy(sun.target.position).add(sunOffset);
    const extent = 19 + (other ? point.distanceTo(other) * .5 : 0);
    const camera = sun.shadow.camera;
    if (camera.right !== extent) {
      Object.assign(camera, { left: -extent, right: extent, top: extent, bottom: -extent });
      camera.updateProjectionMatrix();
    }
  }
  function setSnow(enabled: boolean) {
    snowy = enabled; ground.setSnow(enabled); frostTrees(enabled); refreshLighting();
  }
  return { floor: bounds.min.y * terrainHeightScale, summit: summitPoint.y, summitPoint, setNight, setSnow, focusSunShadow, sunShadowLayers: sun.shadow.camera.layers };
}

const white = flat('#f3e6ce');
const coats = new Map<GoatProfile, { coat: T.MeshStandardMaterial; lighter: T.MeshStandardMaterial; muzzle: T.MeshStandardMaterial }>();
const dark = flat('#342f28'), horn = flat('#a5895f');
const icosa = new T.IcosahedronGeometry(1, 1), ball = new T.SphereGeometry(1, 7, 5), block = new T.BoxGeometry(1, 1, 1);
function piece(group: T.Group, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  group.add(mesh);
  return mesh;
}

export function goat(profile: GoatProfile) {
  const group = new T.Group(), legs: T.Group[] = [];
  let colors = coats.get(profile);
  if (!colors) {
    colors = { coat: flat(profile.coat), lighter: flat(profile.highlight), muzzle: flat(profile.coat) };
    colors.muzzle.color.multiplyScalar(.58);
    coats.set(profile, colors);
  }
  const { coat, lighter, muzzle } = colors;
  piece(group, icosa, coat, 0, .88, -.10, .50, .51, .91);
  piece(group, icosa, lighter, 0, 1.09, .47, .35, .59, .37).rotation.x = .34;
  piece(group, icosa, lighter, 0, 1.56, .67, .33, .34, .43);
  piece(group, ball, muzzle, 0, 1.41, .96, .22, .15, .20);
  piece(group, icosa, coat, 0, 1.18, .83, .13, .23, .13);
  piece(group, icosa, lighter, 0, 1.11, -.96, .13, .26, .12).rotation.x = -.75;
  for (const side of [-1, 1]) {
    piece(group, ball, coat, side * .34, 1.60, .60, .27, .09, .14).rotation.z = side * .31;
    piece(group, ball, dark, side * .275, 1.60, .85, .045, .043, .045);
    const curve = new T.CatmullRomCurve3([new T.Vector3(side * .18, 1.71, .66), new T.Vector3(side * .23, 1.98, .59), new T.Vector3(side * .27, 2.12, .40)]);
    const tube = new T.TubeGeometry(curve, 4, .065, 5, false);
    piece(group, tube, horn, 0, 0, 0, 1, 1, 1);
    for (const z of [-.58, .44]) {
      const leg = new T.Group();
      leg.position.set(side * .31, .70, z);
      piece(leg, block, coat, 0, -.31, 0, .15, .61, .17);
      piece(leg, block, dark, 0, -.61, .05, .17, .15, .24);
      group.add(leg); legs.push(leg);
    }
  }
  group.scale.setScalar(1.30 * profile.size);
  return { group, legs };
}

export function hawk(appearance: HawkAppearance = 'redtail') {
  const black = appearance === 'blackwing';
  const feathers = flat(black ? '#21232e' : '#69462e');
  const wings = flat(black ? '#303440' : '#886041'), tips = flat(black ? '#151721' : '#352822');
  const group = new T.Group(), wingPivots: T.Group[] = [];
  piece(group, icosa, feathers, 0, 0, 0, .34, .29, .81);
  piece(group, icosa, black ? flat('#393949') : white, 0, .09, .63, .23, .23, .29);
  if (black) {
    const bill = flat('#81858d');
    piece(group, icosa, bill, 0, .04, .91, .144, .125, .24);
    piece(group, icosa, bill, 0, -.046, 1.075, .08, .135, .084).rotation.x = -.29;
  } else {
    piece(group, icosa, horn, 0, .01, .88, .105, .12, .20);
  }
  piece(group, icosa, tips, 0, .01, -.86, .32, .075, .37);
  for (const side of [-1, 1]) {
    const wing = new T.Group();
    group.add(wing); wingPivots.push(wing);
    const vertices = [0, .05, .37, side * .88, .11, .28, side * 1.7, .01, .10, side * 2.77, -.13, -.57, side * 2.18, -.05, -.62, side * 1.17, .02, -.44, 0, -.03, -.45];
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex([0, 1, 5, 0, 5, 6, 1, 2, 5, 2, 3, 4, 2, 4, 5]);
    geo.computeVertexNormals();
    const mat = wings.clone(); mat.side = T.DoubleSide;
    piece(wing, geo, mat, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < 5; i++) {
      const feather = piece(wing, icosa, tips, side * (1.45 + i * .22), -.025 - i * .016, -.44 - i * .048, .12, .042, .36);
      feather.rotation.y = -side * (.39 + i * .15);
    }
  }
  group.scale.setScalar(black ? 1.51 : 1.3);
  return { group, wingPivots };
}

export function shadow() {
  const m = new T.Mesh(new T.CircleGeometry(.9, 12), new T.MeshBasicMaterial({ color: '#172116', transparent: true, opacity: .24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
