import * as T from 'three';
import { rainbowBands } from './rainbow-bird';

export const rainbowTrailLifetime = .5;
const maxSamples = 100;
const palette = rainbowBands.map(color => new T.Color(color));
const lanes = palette.length;

type Sample = { at: number; point: T.Vector3; startsRun: boolean };

export function createRainbowTrail(scene: T.Scene) {
  const geometry = new T.BufferGeometry();
  const vertexCount = maxSamples * lanes * 2;
  const positions = new T.BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(new Float32Array(vertexCount * 4), 4).setUsage(T.DynamicDrawUsage);
  const indices = new T.BufferAttribute(new Uint16Array((maxSamples - 1) * lanes * 6), 1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positions); geometry.setAttribute('color', colors); geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
  mesh.name = 'rainbow-trail'; mesh.frustumCulled = false;
  scene.add(mesh);
  const history: Sample[] = [], travel = new T.Vector3(), lateral = new T.Vector3(), sightline = new T.Vector3();
  let emitting = false;

  function update(now: number, point: T.Vector3 | undefined, eye: T.Vector3) {
    while (history.length && now - history[0].at >= rainbowTrailLifetime) history.shift();
    if (point) {
      if (history.length === maxSamples) history.shift();
      history.push({ at: now, point: point.clone(), startsRun: !emitting });
    }
    emitting = point !== undefined;
    let index = 0;
    for (let i = 0; i < history.length; i++) {
      const { at, point, startsRun } = history[i];
      const before = startsRun ? point : history[i - 1]?.point ?? point;
      const after = history[i + 1]?.startsRun ? point : history[i + 1]?.point ?? point;
      travel.subVectors(after, before);
      lateral.crossVectors(travel, sightline.subVectors(eye, point));
      if (lateral.lengthSq() < 1e-5) lateral.set(1, 0, 0);
      else lateral.normalize();
      const life = 1 - (now - at) / rainbowTrailLifetime;
      const halfWidth = .76 * (.30 + .70 * life);
      const row = i * lanes * 2;
      for (let j = 0; j < lanes; j++) {
        const vertex = row + j * 2, color = palette[j];
        for (let edge = 0; edge < 2; edge++) {
          const offset = ((j + edge) / lanes * 2 - 1) * halfWidth;
          positions.setXYZ(vertex + edge, point.x + lateral.x * offset, point.y + lateral.y * offset, point.z + lateral.z * offset);
          colors.setXYZW(vertex + edge, color.r, color.g, color.b, .90 * life ** 1.4);
        }
        if (i > 0 && !startsRun) {
          const prior = vertex - lanes * 2;
          for (const v of [prior, prior + 1, vertex, prior + 1, vertex + 1, vertex]) indices.array[index++] = v;
        }
      }
    }
    geometry.setDrawRange(0, index);
    if (index) positions.needsUpdate = colors.needsUpdate = indices.needsUpdate = true;
    mesh.visible = index > 0;
  }

  function clear() {
    history.length = 0; emitting = false; mesh.visible = false;
    geometry.setDrawRange(0, 0);
  }

  return { update, clear };
}