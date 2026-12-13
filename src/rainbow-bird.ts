import * as T from 'three';

export const rainbowBands = ['#ff4e5e', '#ff9a47', '#fbe25c', '#63ed85', '#47c9ff', '#a983ff'];
const colors = rainbowBands.map(hex => new T.Color(hex));
const featherMaterial = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .65, emissive: '#342849', emissiveIntensity: .28 });
const bodyMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: .65, emissive: '#482e5b', emissiveIntensity: .2 });
const eyeMaterial = new T.MeshStandardMaterial({ color: '#191722', roughness: .3 });
const billMaterial = new T.MeshStandardMaterial({ color: '#ffc972', roughness: .6 });

function bandedSphere() {
  const geometry = new T.SphereGeometry(1, 40, 26);
  const positions = geometry.attributes.position;
  const rgb: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const t = T.MathUtils.clamp(.46 - .28 * positions.getZ(i) + .25 * positions.getY(i), 0, 1);
    const band = t * (colors.length - 1), low = Math.floor(band);
    const c = colors[low].clone().lerp(colors[Math.min(low + 1, colors.length - 1)], band % 1);
    rgb.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  return geometry;
}

function stripedWing() {
  const positions: number[] = [], rgb: number[] = [], faces: number[] = [];
  const span = 54, chord = 12;
  for (let i = 0; i <= span; i++) {
    const t = i / span, band = Math.min(colors.length - 1, Math.floor(t * colors.length));
    const leading = .23 + .4 * Math.sin(t * Math.PI * .95) - .63 * t ** 1.6;
    const width = (.66 + .32 * Math.sin(t * Math.PI)) * (1 - .67 * t ** 4);
    for (let j = 0; j <= chord; j++) {
      const s = j / chord;
      const featherTips = .10 * Math.cos(t * 45) * t * s ** 5;
      positions.push(t * 2.9 + featherTips, .16 * Math.sin(t * Math.PI) + .12 * Math.sin(Math.PI * s) * (1 - t), leading - s * width + featherTips);
      const c = colors[band].clone().multiplyScalar(1.09 - .35 * s + .075 * Math.cos(t * 45));
      rgb.push(c.r, c.g, c.b);
      if (i < span && j < chord) {
        const a = i * (chord + 1) + j, b = a + chord + 1;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(faces); geometry.computeVertexNormals();
  return geometry;
}

const sphere = bandedSphere(), wing = stripedWing();
const eyeGeometry = new T.SphereGeometry(1, 12, 8);
const billGeometry = new T.ConeGeometry(1, 1, 16);

export function createRainbowBird() {
  const group = new T.Group(), wingPivots: T.Group[] = [];
  const part = (geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); group.add(mesh);
    return mesh;
  };
  part(sphere, bodyMaterial, 0, 0, 0, .39, .35, .88);
  part(sphere, bodyMaterial, 0, .16, .69, .28, .29, .31);
  part(sphere, bodyMaterial, 0, -.02, -.91, .39, .10, .52);
  part(billGeometry, billMaterial, 0, .11, 1.02, .11, .30, .11).rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    part(eyeGeometry, eyeMaterial, side * .235, .22, .84, .049, .051, .048);
    const pivot = new T.Group(), feathers = new T.Mesh(wing, featherMaterial);
    pivot.position.x = side * .22;
    feathers.scale.x = side;
    pivot.add(feathers); group.add(pivot); wingPivots.push(pivot);
  }
  return { group, wingPivots };
}