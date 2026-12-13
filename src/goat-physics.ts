export type HawkProfile = { liftCapacityKg: number };

export type GoatProfile = {
  name: string;
  weightKg: number;
  size: number;
  pointsPerMeter: number;
  coat: string;
  highlight: string;
  tag: string;
};

export const defaultHawk: HawkProfile = { liftCapacityKg: 105 };
export const goatClasses = {
  light: { name: 'Light', weightKg: 22, size: .72, pointsPerMeter: 5, coat: '#d2b387', highlight: '#e6c293', tag: '#ffde9d' },
  standard: { name: 'Standard', weightKg: 50, size: 1, pointsPerMeter: 10, coat: '#f3e6ce', highlight: '#fff5e0', tag: '#e1fc8d' },
  heavy: { name: 'Heavy', weightKg: 86, size: 1.36, pointsPerMeter: 28, coat: '#a85738', highlight: '#c17953', tag: '#ff9c72' },
  giant: { name: 'Giant', weightKg: 158, size: 1.802, pointsPerMeter: 42, coat: '#454852', highlight: '#777583', tag: '#d7c1fc' },
} satisfies Record<string, GoatProfile>;

export const goatGravity = 25;
export const grabClearance = .28;

export function tossFor(hawk: HawkProfile, goat: GoatProfile) {
  if (goat.weightKg > hawk.liftCapacityKg) return undefined;
  const power = hawk.liftCapacityKg / defaultHawk.liftCapacityKg;
  const load = (goat.weightKg - goatClasses.standard.weightKg) / hawk.liftCapacityKg;
  const liftDuration = Math.max(.31, .49 + .24 * load);
  const liftFactor = power * Math.max(.48, 1 - 1.18 * load);
  const liftSpeed = 13 * liftFactor, liftAcceleration = 8 * liftFactor;
  const tossSpeed = 12.8 * Math.sqrt(power) * Math.max(.52, 1 - 1.02 * load);
  const throwSpeed = 12.5 * (1 - .24 * load);
  const tossRise = tossSpeed ** 2 / (2 * goatGravity);
  const apexGain = grabClearance + liftSpeed * liftDuration + .5 * liftAcceleration * liftDuration ** 2 + tossRise;
  return { liftDuration, liftSpeed, liftAcceleration, tossSpeed, throwSpeed, tossRise, apexGain };
}

export function pointsForDrop(goat: GoatProfile, meters: number) {
  return Math.round(Math.max(0, meters) * goat.pointsPerMeter);
}
