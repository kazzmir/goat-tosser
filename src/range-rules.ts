export function rangeRules(rangeNumber: number) {
  const upgrades = rangeNumber >= 3;
  return {
    seconds: Math.max(60, 120 - (rangeNumber - 1) * 8),
    targetScore: Math.min(1300, 650 + (rangeNumber - 1) * 75),
    upgrades,
  };
}

export function clockLabel(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
