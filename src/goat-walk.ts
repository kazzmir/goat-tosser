import { MathUtils, Vector3 } from 'three';

type GroundHeight = (x: number, z: number) => number;
type WalkOptions = {
  angle: number;
  radius: number;
  angularSpeed: number;
  sway: number;
  offset: number;
  floor: number;
  summit: Vector3;
  firstSummit: boolean;
};

export function createGoatWalk(options: WalkOptions, height: GroundHeight, random: () => number) {
  const { angle, radius, angularSpeed, sway, offset, floor, summit, firstSummit } = options;
  const relief = summit.y - floor;
  const excursions: { start: number; climb: number; stay: number; end: number; destination: Vector3 }[] = [];

  function foothills(time: number, out: Vector3) {
    const heading = angle + angularSpeed * time;
    const r = radius + sway * Math.sin(time * .34 + offset);
    return out.set(Math.sin(heading) * r, 0, Math.cos(heading) * r);
  }

  function uphill(from: Vector3, altitude: number) {
    const point = new Vector3();
    for (let i = 1; i < 64; i++) {
      point.lerpVectors(from, summit, i / 64);
      if (height(point.x, point.z) >= altitude) return point;
    }
    return summit.clone();
  }

  let start = firstSummit ? 14 + random() * 7 : 17 + random() * 23;
  for (let i = 0; i < 5; i++) {
    const from = foothills(start, new Vector3());
    const originHeight = height(from.x, from.z);
    const fullClimb = (firstSummit && i === 0) || random() < .12;
    const altitude = Math.min(summit.y, Math.max(floor + relief * (.25 + random() * .43), originHeight + relief * .11));
    const destination = fullClimb ? summit.clone() : uphill(from, altitude);
    const distance = Math.hypot(destination.x - from.x, destination.z - from.z);
    const climb = MathUtils.clamp(3 + distance / (3.1 + random() * 1.2), 5.5, 21);
    const stay = fullClimb ? 4.5 + random() * 3.5 : 2 + random() * 3.5;
    const end = start + climb * 2 + stay;
    excursions.push({ start, climb, stay, end, destination });
    start = end + 13 + random() * 20;
  }

  return (time: number, out: Vector3) => {
    foothills(time, out);
    const excursion = excursions.find(route => time >= route.start && time < route.end);
    if (excursion) {
      const elapsed = time - excursion.start;
      const uphillWeight = MathUtils.smoothstep(elapsed, 0, excursion.climb);
      const stayWeight = MathUtils.smoothstep(excursion.end - time, 0, excursion.climb);
      out.lerp(excursion.destination, uphillWeight * stayWeight);
    }
    out.y = height(out.x, out.z);
    return out;
  };
}
