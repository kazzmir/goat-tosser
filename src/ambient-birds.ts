import * as T from 'three';
import { createRainbowBird } from './rainbow-bird';

export type MountainElevation = { floor: number; summit: number };
type SurfaceHeight = (x: number, z: number) => number;

const flightRadius = 138;
const maxBirds = 8;

export function createBirdPath(elevation: MountainElevation, height: SurfaceHeight, random: () => number, rainbowView?: T.Vector3) {
  const { floor, summit } = elevation, relief = summit - floor;
  const heading = rainbowView
    ? Math.atan2(rainbowView.z, rainbowView.x) + (random() < .5 ? -1 : 1) * Math.PI / 2 + (random() - .5) * .65
    : random() * Math.PI * 2;
  const dx = Math.cos(heading), dz = Math.sin(heading);
  const offset = rainbowView
    ? (rainbowView.z * dx - rainbowView.x * dz >= 0 ? 1 : -1) * (24 + random() * 26)
    : (random() + random() - 1) * 76;
  const halfLength = Math.sqrt(flightRadius ** 2 - offset ** 2);
  const start = new T.Vector3(-dx * halfLength - dz * offset, 0, -dz * halfLength + dx * offset);
  const end = new T.Vector3(start.x + dx * 2 * halfLength, 0, start.z + dz * 2 * halfLength);
  const band = random();
  const altitude = rainbowView ? .90 + random() * .20
    : band < .07 ? .60 + random() * .10 : band < .87 ? .70 + random() * .30 : 1 + random() * .10;
  let ridge = floor;
  const samples = Math.ceil(halfLength * 2 / 2);
  for (let i = 0; i <= samples; i++) {
    const at = 2 * halfLength * i / samples;
    ridge = Math.max(ridge, height(start.x + dx * at, start.z + dz * at));
  }
  const ceiling = summit + relief * .10;
  const clearance = ridge + 2.8;
  const y = floor + relief * altitude, slope = (random() - .5) * 6;
  start.y = Math.min(ceiling, Math.max(clearance, y - slope * .5));
  end.y = Math.min(ceiling, Math.max(clearance, y + slope * .5));
  const speed = rainbowView ? 16 + random() * 5 : 19 + random() * 10;
  return { start, end, duration: start.distanceTo(end) / speed };
}

type BirdPath = ReturnType<typeof createBirdPath>;
type BirdRig = { group: T.Group; wings: [T.Group, T.Group] };

export function createAmbientBirds(scene: T.Scene, elevation: MountainElevation, height: SurfaceHeight, random = Math.random) {
  const body = new T.IcosahedronGeometry(1, 0);
  const wing = new T.BufferGeometry();
  wing.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, .22, .56, .07, .28, 1.39, 0, .05, 1.64, -.05, -.23,
    1.13, -.035, -.34, .50, 0, -.28, 0, 0, -.19,
  ], 3));
  wing.setIndex([0, 1, 5, 0, 5, 6, 1, 2, 4, 1, 4, 5, 2, 3, 4]);
  wing.computeVertexNormals();
  const feathers = ['#282d32', '#3f4349', '#534844'].map(color => new T.MeshStandardMaterial({ color, roughness: 1, flatShading: true, side: T.DoubleSide }));
  const birds: (BirdRig & { path: BirdPath; time: number; beat: number; glide: number })[] = [];

  function spawn(progress = 0) {
    const path = createBirdPath(elevation, height, random);
    const group = new T.Group(); group.name = 'ambient-bird';
    const material = feathers[Math.floor(random() * feathers.length)];
    const torso = new T.Mesh(body, material);
    torso.scale.set(.19, .13, .53);
    const tail = new T.Mesh(body, material);
    tail.position.z = -.49; tail.scale.set(.22, .04, .27);
    group.add(torso, tail);
    const makeWing = (side: number) => {
      const pivot = new T.Group(), model = new T.Mesh(wing, material);
      model.scale.x = side;
      pivot.add(model); group.add(pivot);
      return pivot;
    };
    const wings: BirdRig['wings'] = [makeWing(-1), makeWing(1)];
    group.scale.setScalar(.65 + random() * .39);
    group.position.lerpVectors(path.start, path.end, progress);
    group.lookAt(path.end);
    scene.add(group);
    birds.push({ group, wings, path, time: progress * path.duration, beat: 10 + random() * 5, glide: random() * Math.PI * 2 });
  }

  for (let i = 0; i < 3; i++) spawn(.24 + random() * .52);
  let untilNext = .9 + random() * 1.4;
  let untilRainbow = 12 + random() * 8;
  let rainbow: ReturnType<typeof createRainbowBird> & { path: BirdPath; time: number } | undefined;

  function collectRainbow() {
    if (!rainbow) return false;
    scene.remove(rainbow.group);
    rainbow = undefined;
    untilRainbow = 26 + random() * 16;
    return true;
  }

  function spawnRainbow(viewpoint: T.Vector3, progress = .13) {
    if (rainbow) return false;
    const path = createBirdPath(elevation, height, random, viewpoint);
    const rig = createRainbowBird();
    rig.group.name = 'rainbow-bird';
    rig.group.position.lerpVectors(path.start, path.end, progress);
    rig.group.lookAt(path.end);
    scene.add(rig.group);
    rainbow = { ...rig, path, time: path.duration * progress };
    return true;
  }

  function update(dt: number, viewpoint: T.Vector3, rareEnabled = true) {
    for (let i = birds.length - 1; i >= 0; i--) {
      const bird = birds[i];
      bird.time += dt;
      if (bird.time >= bird.path.duration) {
        scene.remove(bird.group);
        birds.splice(i, 1);
        continue;
      }
      bird.group.position.lerpVectors(bird.path.start, bird.path.end, bird.time / bird.path.duration);
      const flap = T.MathUtils.smoothstep(Math.sin(bird.time * 1.6 + bird.glide), -.42, .28);
      const bank = .08 + Math.sin(bird.time * bird.beat + bird.glide) * .58 * flap;
      bird.wings[0].rotation.z = -bank;
      bird.wings[1].rotation.z = bank;
    }
    untilNext -= dt;
    if (untilNext <= 0) {
      if (birds.length < maxBirds) spawn();
      untilNext = 1.55 + random() * 1.65;
    }
    if (rainbow) {
      rainbow.time += dt;
      if (rainbow.time >= rainbow.path.duration) collectRainbow();
      else {
        rainbow.group.position.lerpVectors(rainbow.path.start, rainbow.path.end, rainbow.time / rainbow.path.duration);
        const flap = Math.sin(rainbow.time * 13) * .38;
        rainbow.wingPivots[0].rotation.z = -flap;
        rainbow.wingPivots[1].rotation.z = flap;
      }
    } else if (rareEnabled) {
      untilRainbow -= dt;
      if (untilRainbow <= 0) return spawnRainbow(viewpoint);
    }
    return false;
  }

  return { update, get rainbow() { return rainbow; }, collectRainbow, spawnRainbow };
}
