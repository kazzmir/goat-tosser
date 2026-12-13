import * as T from 'three';

export function snowWindAt(seconds: number, out: T.Vector2) {
  const heading = .8 + seconds * .21 + Math.sin(seconds * .37) * .58;
  const gust = 3.8 + 1.45 * Math.sin(seconds * .27) + .65 * Math.sin(seconds * .66);
  return out.set(Math.cos(heading) * gust, Math.sin(heading) * gust);
}

export function createSnowfall(scene: T.Scene, random = Math.random, count = 5800) {
  const positions = new Float32Array(count * 3), sizes = new Float32Array(count);
  const fallSpeeds = new Float32Array(count), flutter = new Float32Array(count);
  const width = 258, depth = 258, height = 148;
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - .5) * width;
    positions[i * 3 + 1] = random() * height;
    positions[i * 3 + 2] = (random() - .5) * depth;
    sizes[i] = .11 + random() * .31;
    fallSpeeds[i] = 4 + random() * 6;
    flutter[i] = random() * Math.PI * 2;
  }
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('size', new T.BufferAttribute(sizes, 1));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { viewportPixels: { value: 720 }, opacity: { value: .84 } },
    vertexShader: `
      attribute float size;
      uniform float viewportPixels;
      varying float flakeAlpha;
      void main() {
        vec4 center = modelViewMatrix * vec4(position, 1.0);
        float depth = -center.z;
        gl_Position = projectionMatrix * center;
        gl_PointSize = clamp(viewportPixels * size / max(1.0, depth), 1.4, 11.0);
        flakeAlpha = smoothstep(1.5, 8.0, depth) * (1.0 - smoothstep(105.0, 183.0, depth));
      }`,
    fragmentShader: `
      uniform float opacity;
      varying float flakeAlpha;
      void main() {
        float radius = length(gl_PointCoord - 0.5);
        float feather = 1.0 - smoothstep(0.13, 0.5, radius);
        gl_FragColor = vec4(0.94, 0.98, 1.0, feather * opacity * flakeAlpha);
      }`,
  });
  const flakes = new T.Points(geometry, material);
  flakes.name = 'falling-snow'; flakes.frustumCulled = false; flakes.visible = false;
  scene.add(flakes);
  const wind = new T.Vector2();
  const wrap = (value: number, min: number, span: number) => value < min || value >= min + span
    ? min + T.MathUtils.euclideanModulo(value - min, span) : value;

  function update(dt: number, time: number, eye: T.Vector3, pixels: number, night: boolean) {
    if (!flakes.visible) return;
    snowWindAt(time, wind);
    material.uniforms.viewportPixels.value = pixels;
    material.uniforms.opacity.value = night ? .38 : .91;
    for (let i = 0; i < count; i++) {
      const p = i * 3, swirl = time * 1.15 + flutter[i];
      positions[p] = wrap(positions[p] + (wind.x + Math.sin(swirl) * .85) * dt, eye.x - width * .5, width);
      positions[p + 1] = wrap(positions[p + 1] - fallSpeeds[i] * dt, eye.y - 83, height);
      positions[p + 2] = wrap(positions[p + 2] + (wind.y + Math.cos(swirl) * .85) * dt, eye.z - depth * .5, depth);
    }
    position.needsUpdate = true;
  }

  return { flakes, update };
}
