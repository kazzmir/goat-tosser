import { standardLiftCapacityKg, type HawkProfile } from './goat-physics';
import { rechargeMilliseconds, staminaCapacity } from './stamina';

export type HawkAppearance = 'redtail' | 'blackwing';

export type PlayableHawk = HawkProfile & {
  name: string;
  appearance: HawkAppearance;
  portrait: string;
  flightSpeed: number;
  returnSpeed: number;
  staminaBars: number;
  rechargeMsPerBar: number;
};

export const defaultHawk: PlayableHawk = {
  name: 'Redtail', appearance: 'redtail', portrait: '/hawk-portrait.svg',
  flightSpeed: 112, returnSpeed: 132, staminaBars: staminaCapacity, liftCapacityKg: standardLiftCapacityKg,
  rechargeMsPerBar: rechargeMilliseconds,
};

export const blackwing: PlayableHawk = {
  name: 'Blackwing', appearance: 'blackwing', portrait: '/blackwing-portrait.svg',
  flightSpeed: 84, returnSpeed: 99, staminaBars: 2, liftCapacityKg: 190,
  rechargeMsPerBar: rechargeMilliseconds / .8,
};

export const hawkProfiles = [defaultHawk, blackwing];