import * as T from 'three';
import { random } from './world';
import type { HawkAppearance } from './hawks';

const surface = (color: T.ColorRepresentation, roughness = .8) => new T.MeshStandardMaterial({ color, roughness });
const sphere = new T.SphereGeometry(1, 40, 28);
function palette(shade: string, base: string, sheen: string, breast: string, cere: string, bill: string, tip: string) {
  return {
    shade: new T.Color(shade), brown: new T.Color(base), rust: new T.Color(sheen), cream: new T.Color(breast),
    gold: new T.Color(cere), slate: new T.Color(bill), tip: new T.Color(tip),
  };
}
const palettes = {
  redtail: palette('#37231a', '#794d30', '#af794d', '#ead1a2', '#e8a64a', '#797b73', '#292b2b'),
  blackwing: palette('#13151d', '#262936', '#4e5162', '#4a4956', '#999482', '#707988', '#1b212d'),
  rainbow: palette('#503168', '#826ab5', '#b2b9df', '#daebc6', '#f3bd67', '#a96fa7', '#443453'),
};
type Pigments = ReturnType<typeof palette>;
const axisY = new T.Vector3(0, 1, 0);
const smooth = T.MathUtils.smoothstep;

function oval(parent: T.Group, mat: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const mesh = new T.Mesh(sphere, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

function coat(x: number, y: number, z: number, chest: boolean, pigments: Pigments) {
  const front = smooth(z, chest ? -.1 : .24, .86);
  const pale = front * (chest ? .95 : 1 - smooth(y, -.68, .12));
  const mottle = .5 + .5 * Math.sin(x * 19 + Math.sin(y * 18 + z * 4)) * Math.cos(z * 14 - y * 22);
  const color = pigments.shade.clone().lerp(pigments.brown, .4 + .45 * mottle)
    .lerp(pigments.rust, smooth(y, -.5, .9) * .48 + front * .28)
    .lerp(pigments.cream, pale * (.73 + .27 * mottle));
  if (pigments === palettes.rainbow) {
    const hue = T.MathUtils.euclideanModulo((1 - y) * .39 + z * .08 + (chest ? .36 : 0), 1);
    color.lerp(new T.Color().setHSL(hue, .74, .34 + mottle * .18), .82);
  }
  return color;
}

// Small curved, overlapping feather surfaces, with a raised central shaft.
function featherGeometry() {
  const coords: number[] = [], faces: number[] = [];
  for (let j = 0; j <= 8; j++) {
    const t = j / 8;
    const width = .48 * Math.sin(Math.PI * (.12 + .88 * t)) ** .72 + .008;
    for (let i = 0; i <= 6; i++) {
      const u = i / 3 - 1;
      coords.push(u * width, -t, .28 * Math.sin(t * Math.PI * .86) * (1 - .8 * Math.abs(u)) + .14 * t * t);
      if (j < 8 && i < 6) {
        const a = j * 7 + i, b = a + 7;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

function plumage(parent: T.Group, origin: T.Vector3, radii: T.Vector3, chest: boolean, pigments: Pigments) {
  const geo = new T.SphereGeometry(1, 72, 48);
  const positions = geo.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const color = coat(positions.getX(i), positions.getY(i), positions.getZ(i), chest, pigments);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const skin = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .94 }));
  skin.position.copy(origin); skin.scale.copy(radii);
  parent.add(skin);

  const rng = random(chest ? 81 : 45);
  const layers = chest ? 11 : 15, columns = chest ? 33 : 40;
  const feathers = new T.InstancedMesh(featherGeometry(), surface('#ffffff'), layers * columns);
  const dummy = new T.Object3D(), basis = new T.Matrix4();
  const normal = new T.Vector3(), up = new T.Vector3(), right = new T.Vector3();
  let count = 0;
  for (let layer = 0; layer < layers; layer++) {
    for (let i = 0; i < columns; i++) {
      const y = .91 - (layer + rng() * .34) * 1.85 / layers;
      const angle = ((i + .5 * (layer % 2) + .3 * rng()) / columns) * Math.PI * 2;
      const r = Math.sqrt(1 - y * y), x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      // Keep the face smooth around the eye socket and the base of the bill.
      if (!chest && z > .39 && y > -.30 && y < .52) continue;
      normal.set(x / radii.x, y / radii.y, z / radii.z).normalize();
      up.copy(axisY).addScaledVector(normal, -normal.y).normalize();
      right.crossVectors(up, normal);
      dummy.position.copy(origin).addScaledVector(normal, .006);
      dummy.position.x += x * radii.x;
      dummy.position.y += y * radii.y;
      dummy.position.z += z * radii.z;
      dummy.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, normal));
      dummy.rotateZ((rng() - .5) * .33);
      const w = (chest ? .154 : .106) * (.68 + .32 * r) * (.78 + rng() * .46);
      const l = (chest ? .26 : .16) * (.73 + rng() * .44);
      dummy.scale.set(w, l, w * .85);
      dummy.updateMatrix();
      feathers.setMatrixAt(count, dummy.matrix);
      feathers.setColorAt(count++, coat(x, y, z, chest, pigments).multiplyScalar(.76 + rng() * .48));
    }
  }
  feathers.count = count;
  parent.add(feathers);
}

// Beak cross-sections follow a curved centerline all the way around the hook.
function bill(parent: T.Group, profile: number[][], upper: boolean, pigments: Pigments) {
  const spine = new T.CatmullRomCurve3(profile.map(([z, y]) => new T.Vector3(0, y, z)), false, 'catmullrom');
  const shapes = new T.CatmullRomCurve3(profile.map(([, , w, h]) => new T.Vector3(w, h, 0)), false, 'catmullrom');
  const vertices: number[] = [], colors: number[] = [], faces: number[] = [];
  const rings = 56, sides = 36;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, center = spine.getPoint(t), tangent = spine.getTangent(t), size = shapes.getPoint(t);
    for (let j = 0; j <= sides; j++) {
      const a = j * 2 * Math.PI / sides, side = Math.sin(a);
      vertices.push(Math.cos(a) * Math.max(.002, size.x), center.y + tangent.z * side * Math.max(.002, size.y), center.z - tangent.y * side * Math.max(.002, size.y));
      const color = pigments.gold.clone().lerp(pigments.slate, smooth(t, upper ? .24 : .06, upper ? .49 : .51))
        .lerp(pigments.tip, smooth(t, .58, .97)).multiplyScalar(.90 + side * .13);
      colors.push(color.r, color.g, color.b);
      if (i < rings && j < sides) {
        const index = i * (sides + 1) + j, next = index + sides + 1;
        faces.push(index, index + 1, next, index + 1, next + 1, next);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(faces); geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .52 }));
  parent.add(mesh);
  return mesh;
}

function irisTexture() {
  const size = 128, pixels = new Uint8Array(size * size * 4), rng = random(341);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + .5) / size * 2 - 1, dy = (y + .5) / size * 2 - 1;
    const r = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    const fibers = .5 + .26 * Math.sin(angle * 43 + r * 10) + .18 * Math.cos(angle * 89 - r * 23) + rng() * .15;
    const rim = 1 - smooth(r, .84, .99) * .75;
    const i = (y * size + x) * 4;
    pixels[i] = (184 + 62 * fibers) * rim;
    pixels[i + 1] = (95 + 72 * fibers) * rim;
    pixels[i + 2] = (25 + 31 * fibers) * rim;
    pixels[i + 3] = 255;
  }
  const tex = new T.DataTexture(pixels, size, size);
  tex.colorSpace = T.SRGBColorSpace; tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

function eyes(head: T.Group, black: boolean) {
  const apertures: T.Group[] = [];
  const socket = surface(black ? '#30303c' : '#65432f');
  const liner = surface(black ? '#191920' : '#301e16', .51), brow = surface(black ? '#41434f' : '#71472a');
  const pupil = surface('#0d100d', .14), glint = new T.MeshBasicMaterial({ color: '#fff1cb' });
  const iris = new T.MeshStandardMaterial({ map: irisTexture(), roughness: .39 });
  const irisGeo = new T.CircleGeometry(.119, 64);
  for (const side of [-1, 1]) {
    const eye = new T.Group();
    eye.position.set(side * .53, .265, .423);
    const normal = new T.Vector3(side * .87, .05, .49).normalize();
    eye.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal);
    head.add(eye);
    oval(eye, socket, 0, 0, -.023, .239, .207, .139);
    const aperture = new T.Group();
    aperture.name = 'eye-aperture';
    eye.add(aperture); apertures.push(aperture);
    oval(aperture, liner, 0, 0, .075, .171, .146, .077);
    const disc = new T.Mesh(irisGeo, iris);
    disc.position.z = .151; aperture.add(disc);
    oval(aperture, pupil, .006, 0, .153, .065, .065, .025);
    oval(aperture, glint, -.027, .035, .174, .019, .015, .007);
    oval(aperture, glint, .035, -.027, .172, .007, .006, .004);
    const points = [new T.Vector3(-.193, .042, .081), new T.Vector3(-.112, .126, .12), new T.Vector3(.019, .118, .138), new T.Vector3(.17, .067, .102)];
    const rim = new T.TubeGeometry(new T.CatmullRomCurve3(points), 28, .042, 10, false);
    eye.add(new T.Mesh(rim, brow));
  }
  return apertures;
}

export function createIdleHawk(appearance: HawkAppearance = 'redtail') {
  const group = new T.Group(), head = new T.Group();
  const pigments = palettes[appearance], black = appearance === 'blackwing';
  // The portrait camera looks along -Z; a yaw of 180° faces the range.
  group.rotation.y = T.MathUtils.degToRad(195);
  head.rotation.order = 'YXZ';
  head.name = 'head';
  group.add(head);
  plumage(group, new T.Vector3(0, -.93, -.21), new T.Vector3(.63, 1.04, .65), true, pigments);
  plumage(head, new T.Vector3(0, .17, .01), new T.Vector3(.67, .725, .76), false, pigments);
  const jaw = new T.Group();
  jaw.name = 'lower-beak-hinge';
  jaw.position.set(0, -.16, .56);
  head.add(jaw);
  const lower = bill(jaw, black
    ? [[.61, -.187, .21, .075], [.81, -.188, .23, .082], [1.02, -.21, .176, .068], [1.20, -.254, .096, .04], [1.29, -.293, .006, .005]]
    : [[.61, -.177, .19, .068], [.77, -.175, .204, .077], [.96, -.206, .158, .069], [1.10, -.242, .092, .042], [1.18, -.277, .006, .005]], false, pigments);
  lower.position.copy(jaw.position).negate();
  oval(jaw, surface('#633c3a'), 0, .041, .35, .086, .019, .132);
  bill(head, black
    ? [[.53, .025, .248, .164], [.75, .028, .279, .204], [1.00, -.019, .228, .17], [1.207, -.085, .167, .126], [1.344, -.193, .099, .089], [1.363, -.359, .051, .055], [1.29, -.531, .005, .004]]
    : [[.53, -.007, .225, .143], [.70, .007, .252, .168], [.92, -.027, .207, .154], [1.105, -.104, .146, .122], [1.207, -.234, .094, .098], [1.222, -.393, .057, .059], [1.166, -.482, .005, .004]], true, pigments);
  const nostril = surface(black ? '#363746' : '#52301d', .91);
  for (const side of [-1, 1]) {
    const mesh = oval(head, nostril, side * (black ? .272 : .244), .046, .753, .045, .024, .012);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(side * .96, .22, .15).normalize());
  }
  const apertures = eyes(head, black);
  const rng = random(93);
  let time = 0, nextBlink = 2.6, nextLook = 5.0, nextGape = 4.45;

  function update(dt: number) {
    time += dt;
    const blinkAge = time - nextBlink;
    const blink = blinkAge >= 0 && blinkAge < .17 ? Math.sin(Math.PI * blinkAge / .17) ** 1.15 : 0;
    if (blinkAge >= .17) nextBlink = time + 2.4 + 3 * rng();
    for (const aperture of apertures) {
      aperture.scale.y = 1 - .98 * blink;
      aperture.position.y = -.024 * blink;
    }
    const lookAge = time - nextLook;
    const look = lookAge > 0 && lookAge < 1.65 ? Math.sin(Math.PI * lookAge / 1.65) ** 2 : 0;
    if (lookAge >= 1.65) nextLook = time + 4.5 + 3.5 * rng();
    const gapeAge = time - nextGape;
    jaw.rotation.x = .46 * smooth(gapeAge, 0, .23) * (1 - smooth(gapeAge, .34, .78));
    if (gapeAge >= .78) nextGape = time + 4.6 + 3.7 * rng();
    head.rotation.x = -.035 - .27 * look + .014 * Math.sin(time * 2.15);
    head.rotation.y = T.MathUtils.degToRad(25) * Math.sin(time * .28 + Math.asin(.2));
    head.rotation.z = .018 * Math.sin(time * 1.65);
    head.position.y = .013 * Math.sin(time * 2.6);
  }

  update(0);
  return { group, update };
}
