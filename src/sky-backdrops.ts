const daySkies = ['alpine.svg', 'alpine-day-glacier.svg', 'alpine-day-gold.svg'];
const nightSkies = ['alpine-night.svg', 'alpine-night-aurora.svg', 'alpine-night-cirque.svg'];
const snowSkies = ['alpine-snow.svg', 'alpine-snow-whiteout.svg', 'alpine-snow-dawn.svg'];

export function backdropForRange(range: number, night: boolean, snow: boolean, offset = 0) {
  const skies = night ? nightSkies : snow ? snowSkies : daySkies;
  const index = Math.floor((range - 1) / (night || snow ? 4 : 2));
  return skies[(index + offset) % skies.length];
}
