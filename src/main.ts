import * as T from 'three';
import { goat, hawk, height, landscape, random, shadow, terrainWidthScale } from './world';
import { createScoreReveal } from './score-reveal';
import { createIdleHawk } from './idle-hawk';
import { HawkStamina } from './stamina';
import { goatClasses, goatGravity, grabClearance, pointsForDrop, tossFor, type GoatProfile } from './goat-physics';
import { defaultHawk, hawkProfiles } from './hawks';
import { createAmbientBirds } from './ambient-birds';
import { createRainbowBird } from './rainbow-bird';
import { createRainbowTrail } from './rainbow-trail';
import { aimHawkCamera, placeHawkCamera } from './hawk-view';
import { createAimSpotlight } from './night-light';
import { createWindAmbience } from './wind-ambience';
import { clockLabel, rangeRules } from './range-rules';
import { createGoatWalk } from './goat-walk';
import { createSnowfall } from './snowfall';
import { createSantaFlyby, santaBonus } from './santa-flyby';
import { createSupermanFlyby, supermanBonus } from './superman-flyby';
import { createFrameMeter } from './frame-meter';
import { backdropForRange } from './sky-backdrops';
import './style.css';

const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const viewport = el('viewport'), range = el('range'), reticle = el('reticle'), status = el('status');
const dialog = el<HTMLDialogElement>('help-dialog');
const hawkViewButton = el<HTMLButtonElement>('hawk-view'), hawkOverlay = el('hawk-overlay');
const tossesLabel = el('tosses'), shotsLabel = el('shots'), toast = el('toast'), bearing = el('bearing'), targetLabel = el('target-label');
const sound = el<HTMLButtonElement>('sound'), windSound = el<HTMLButtonElement>('wind-sound');
const volumeSlider = el<HTMLInputElement>('sound-volume'), volumeValue = el('volume-value');
const fallScore = el('fall-score'), landedScore = el('landed-score'), scoreDistance = el('score-distance'), totalScore = el('total-score');
const rangeClear = el('range-clear'), finalScore = el('range-final-score'), nextRange = el<HTMLButtonElement>('next-range');
const rangeTimer = el('range-timer'), rangeResult = el('range-result'), retryRange = el<HTMLButtonElement>('retry-range');
const requestedRange = Number(new URLSearchParams(location.search).get('range'));
const rangeNumber = Number.isSafeInteger(requestedRange) && requestedRange > 0 && requestedRange < Number.MAX_SAFE_INTEGER ? requestedRange : 1;
const rules = rangeRules(rangeNumber);
el('new-game').addEventListener('click', () => {
  const url = new URL(location.href);
  url.searchParams.delete('range');
  url.hash = '';
  if (url.href === location.href) location.reload();
  else location.assign(url);
});
el('range-target').textContent = rules.targetScore.toLocaleString('en-US');
let audio: AudioContext | undefined, masterBus: GainNode | undefined;
const wind = createWindAmbience(`${import.meta.env.BASE_URL}audio/mountain-wind.mp3`);
const soundSetting = 'goat-tosser.sound', volumeSetting = 'goat-tosser.volume', windSetting = 'goat-tosser.wind';
let muted = false, windEnabled = true, masterLevel = 100;
try {
  muted = localStorage.getItem(soundSetting) === 'off';
  windEnabled = localStorage.getItem(windSetting) !== 'off';
  const saved = localStorage.getItem(volumeSetting);
  if (saved !== null && Number.isFinite(Number(saved))) masterLevel = T.MathUtils.clamp(Math.round(Number(saved)), 0, 100);
} catch { /* Use defaults when storage is unavailable. */ }
const effectiveVolume = () => muted ? 0 : masterLevel / 100;

function unlockSynth() {
  if (typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  if (!masterBus) {
    masterBus = audio.createGain();
    masterBus.gain.value = effectiveVolume();
    masterBus.connect(audio.destination);
  }
  if (audio.state !== 'running') void audio.resume().catch(() => {});
  if (windEnabled) wind.start(audio, masterBus);
}

function beginAmbientAudio() {
  if (!muted) unlockSynth();
}
document.addEventListener('click', beginAmbientAudio);
document.addEventListener('keydown', beginAmbientAudio);
const recordings: { clip: HTMLAudioElement; level: number }[] = [];
function recording(file: string, level: number) {
  const clip = new Audio(`${import.meta.env.BASE_URL}audio/${file}`);
  clip.preload = 'auto';
  recordings.push({ clip, level });
  return clip;
}
const hawkCry = recording('hawk-launch.mp3', .58);
const santaLaugh = recording('santa-laugh.mp3', .34);
const goatSplats = Array.from({ length: 6 }, (_, i) => recording(`goat-splat-${i + 1}.mp3`, .68));
const goatBleats = Array.from({ length: 6 }, (_, i) => recording(`goat-bleat-${i + 1}.mp3`, .32));
let lastSplat: HTMLAudioElement | undefined, lastBleat: HTMLAudioElement | undefined;

function chooseClip(clips: HTMLAudioElement[], previous?: HTMLAudioElement) {
  const choices = clips.filter(clip => clip !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}

function playRecording(clip: HTMLAudioElement) {
  clip.currentTime = 0;
  void clip.play().catch(() => {});
}

function cue(kind: 'launch' | 'bleat' | 'bonus' | 'land' | 'miss') {
  if (muted) return;
  if (kind === 'launch' || kind === 'land' || kind === 'bleat') {
    if (kind === 'launch') unlockSynth();
    const clip = kind === 'launch' ? hawkCry : kind === 'land'
      ? (lastSplat = chooseClip(goatSplats, lastSplat))
      : (lastBleat = chooseClip(goatBleats, lastBleat));
    playRecording(clip);
    return;
  }
  if (!audio || !masterBus || audio.state !== 'running') return;
  const osc = audio.createOscillator(), volume = audio.createGain(), t = audio.currentTime;
  const [from, to, length] = { bonus: [150, 235, .15], miss: [160, 55, .20] }[kind];
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  volume.gain.setValueAtTime(.0001, t);
  volume.gain.exponentialRampToValueAtTime(.11, t + .025);
  volume.gain.exponentialRampToValueAtTime(.0001, t + length);
  osc.connect(volume).connect(masterBus); osc.start(t); osc.stop(t + length + .01);
}

function renderSoundSetting() {
  sound.setAttribute('aria-pressed', String(!muted));
  sound.setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
  sound.querySelector('span')!.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  el('sound-waves').setAttribute('d', muted ? 'm16 10 4 4m0-4-4 4' : 'M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12');
  windSound.setAttribute('aria-pressed', String(windEnabled));
  windSound.setAttribute('aria-label', windEnabled ? 'Mute wind' : 'Enable wind');
  windSound.querySelector('span')!.textContent = windEnabled ? 'WIND ON' : 'WIND OFF';
}
function applyVolume() {
  const gain = effectiveVolume();
  for (const { clip, level } of recordings) clip.volume = level * gain;
  if (audio && masterBus) {
    const now = audio.currentTime;
    masterBus.gain.cancelScheduledValues(now);
    masterBus.gain.setTargetAtTime(gain, now, .02);
  }
  volumeSlider.value = String(masterLevel);
  volumeSlider.setAttribute('aria-valuetext', `${masterLevel} percent`);
  volumeValue.textContent = `${masterLevel}%`;
}
renderSoundSetting();
applyVolume();
// Try on load; the click and key handlers retry if the browser blocks autoplay.
beginAmbientAudio();
volumeSlider.addEventListener('input', () => {
  masterLevel = volumeSlider.valueAsNumber;
  try { localStorage.setItem(volumeSetting, String(masterLevel)); }
  catch { /* The slider still works when storage is unavailable. */ }
  applyVolume();
});
sound.addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem(soundSetting, muted ? 'off' : 'on'); }
  catch { /* The toggle still works when storage is unavailable. */ }
  if (muted) {
    for (const { clip } of recordings) clip.pause();
    if (audio) wind.stop(audio);
  } else unlockSynth();
  renderSoundSetting();
  applyVolume();
});
windSound.addEventListener('click', () => {
  windEnabled = !windEnabled;
  try { localStorage.setItem(windSetting, windEnabled ? 'on' : 'off'); }
  catch { /* Wind can still be toggled when storage is unavailable. */ }
  if (!windEnabled && audio) wind.stop(audio);
  else if (windEnabled && !muted) unlockSynth();
  renderSoundSetting();
});
el('help').addEventListener('click', () => dialog.showModal());
el('close-help').addEventListener('click', () => dialog.close());

function game() {
  let renderer: T.WebGLRenderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); }
  catch {
    el('error').hidden = false; reticle.style.display = 'none';
    [hawkViewButton, el<HTMLButtonElement>('reset'), el<HTMLButtonElement>('orbit-left'), el<HTMLButtonElement>('orbit-right'), el<HTMLButtonElement>('developer-mode')].forEach(b => b.disabled = true);
    status.querySelector('b')!.textContent = 'RANGE OFFLINE';
    return;
  }
  const scene = new T.Scene(), elevationRange = landscape(scene, rangeNumber);
  const spot = createAimSpotlight(scene);
  const snowfall = createSnowfall(scene);
  const santa = createSantaFlyby(scene, elevationRange, height);
  const superman = createSupermanFlyby(scene, elevationRange, height);
  const terrainRelief = elevationRange.summit - elevationRange.floor;
  const ambient = createAmbientBirds(scene, elevationRange, height);
  const rainbowTrail = createRainbowTrail(scene);
  const scoreReveal = createScoreReveal(el('score-reveal'));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(41, 1, .25, 355);
  const hawkCamera = new T.PerspectiveCamera(65, 1, .10, 355);
  const hawkBodyLayer = 1;
  camera.layers.enable(hawkBodyLayer);
  // Light cameras include the hawk even when Hawk View hides its body.
  elevationRange.sunShadowLayers.enable(hawkBodyLayer);
  spot.light.shadow.camera.layers.enable(hawkBodyLayer);
  let hawkView = false;
  function toggleHawkView() {
    hawkView = !hawkView;
    hawkViewButton.setAttribute('aria-pressed', String(hawkView));
  }
  hawkViewButton.addEventListener('click', event => {
    toggleHawkView();
    if (event.detail > 0) viewport.focus({ preventScroll: true });
  });
  const portrait = new T.Scene(), portraitCamera = new T.PerspectiveCamera(41, 1, .25, 20);
  const cardTemplate = el<HTMLTemplateElement>('hawk-card');
  const hud = el('hawk-hud');
  const roster = (rules.upgrades ? hawkProfiles : [defaultHawk]).map((profile, index) => {
    const bird = profile.appearance === 'rainbow' ? createRainbowBird() : hawk(profile.appearance);
    const idle = createIdleHawk(profile.appearance);
    bird.group.visible = false; idle.group.visible = index === 0;
    bird.group.traverse(part => {
      part.layers.set(hawkBodyLayer);
      if (part instanceof T.Mesh) part.castShadow = true;
    });
    scene.add(bird.group); portrait.add(idle.group);
    const card = cardTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
    card.classList.toggle('bonus', Boolean(profile.limited));
    card.hidden = Boolean(profile.limited);
    const button = card.querySelector('button')!, image = card.querySelector('img')!;
    const key = String(index + 1);
    button.setAttribute('aria-label', `Select ${profile.name}`);
    button.setAttribute('aria-keyshortcuts', key);
    button.title = `${key} · ${profile.name} · lifts up to ${profile.liftCapacityKg} kg`;
    button.addEventListener('click', event => {
      selectHawk(index);
      if (event.detail > 0) viewport.focus({ preventScroll: true });
    });
    image.src = `${import.meta.env.BASE_URL}${profile.portrait}`;
    card.querySelector('.hawk-key')!.textContent = key;
    card.querySelector('.hawk-name')!.textContent = profile.name.toUpperCase();
    const stamina = new HawkStamina(profile.staminaBars, profile.rechargeMsPerBar);
    const meter = card.querySelector<HTMLElement>('.stamina-track')!;
    meter.setAttribute('aria-label', `${profile.name} stamina`);
    meter.setAttribute('aria-valuemax', String(stamina.capacity));
    const bars = Array.from({ length: stamina.capacity }, () => document.createElement('span'));
    meter.append(...bars);
    const readout = card.querySelector('.stamina-readout')!;
    hud.append(card);
    return { index, profile, bird, idle, card, button, stamina, meter, bars, readout, lastStamina: -1 };
  });
  let activeHawk = roster[0], lastPermanentHawk = activeHawk;
  const bonusHawk = roster.find(h => h.profile.limited);
  let rangeFinished = false, deadline = Infinity;
  const portraitKey = new T.DirectionalLight('#ffe3b6', 2.55);
  const portraitRim = new T.DirectionalLight('#ccdfe0', 1.25);
  portraitKey.position.set(-5, 8, 4);
  portraitRim.position.set(4, 3, -12);
  const portraitFill = new T.HemisphereLight('#f1e6d5', '#756b57', 1.65);
  portrait.add(portraitFill, portraitKey, portraitRim);

  const developerModeButton = el<HTMLButtonElement>('developer-mode'), developerTools = el('developer-tools');
  const frameMeter = createFrameMeter(el('developer-fps'), el('developer-frame-time'), document.querySelector<SVGSVGElement>('#developer-frame-graph')!);
  const daylightButton = el<HTMLButtonElement>('set-daylight'), nightButton = el<HTMLButtonElement>('set-night');
  const snowButton = el<HTMLButtonElement>('toggle-snow');
  let developerMode = false, nightMode = false;
  let nightAnchor: T.Vector3 | undefined;
  const sky = range.querySelector<HTMLElement>('.sky')!;
  const backdropOffsets = { daylight: 0, night: 0, snow: 0 };
  const backdropMode = () => nightMode ? 'night' : snowfall.flakes.visible ? 'snow' : 'daylight';
  function refreshBackdrop() {
    const name = backdropForRange(rangeNumber, nightMode, snowfall.flakes.visible, backdropOffsets[backdropMode()]);
    sky.style.backgroundImage = `url("${import.meta.env.BASE_URL}${name}")`;
  }
  function setNight(night: boolean) {
    if (night !== nightMode) nightAnchor = undefined;
    nightMode = night;
    range.dataset.lighting = night ? 'night' : 'daylight';
    elevationRange.setNight(night);
    refreshBackdrop();
    spot.light.visible = night;
    if (night) superman.reset();
    renderer.shadowMap.needsUpdate = true;
    portraitFill.intensity = night ? .44 : 1.65;
    portraitKey.intensity = night ? .9 : 2.55;
    portraitRim.intensity = night ? .63 : 1.25;
    daylightButton.setAttribute('aria-pressed', String(!night));
    nightButton.setAttribute('aria-pressed', String(night));
  }
  function setSnow(snowy: boolean) {
    range.dataset.weather = snowy ? 'snow' : 'clear';
    elevationRange.setSnow(snowy);
    snowfall.flakes.visible = snowy;
    refreshBackdrop();
    if (snowy) superman.reset();
    else { santa.reset(); santaLaugh.pause(); }
    snowButton.setAttribute('aria-pressed', String(snowy));
  }
  setNight(rangeNumber % 4 === 2);
  setSnow(rangeNumber % 4 === 0);
  developerModeButton.addEventListener('click', () => {
    developerMode = !developerMode;
    developerModeButton.setAttribute('aria-pressed', String(developerMode));
    developerTools.hidden = !developerMode;
    frameMeter.reset();
    if (developerMode) {
      dialog.close();
      (nightMode ? nightButton : daylightButton).focus({ preventScroll: true });
    }
  });
  daylightButton.addEventListener('click', () => { if (developerMode) setNight(false); });
  nightButton.addEventListener('click', () => { if (developerMode) setNight(true); });
  snowButton.addEventListener('click', () => { if (developerMode) setSnow(!snowfall.flakes.visible); });
  el('change-background').addEventListener('click', () => {
    if (!developerMode) return;
    backdropOffsets[backdropMode()]++;
    refreshBackdrop();
  });
  el('add-rainbow').addEventListener('click', () => {
    if (!developerMode) return;
    ambient.collectRainbow();
    ambient.spawnRainbow(camera.position, .4);
  });
  const rng = random(84), fxRng = random(702);
  const ray = new T.Raycaster(), aim = new T.Vector2(.5, .52);
  let touchAim: { x: number; y: number } | undefined;
  const target = new T.Vector3(), v = new T.Vector3(), probe = new T.Vector3();
  const forward = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
  const direction = new T.Vector3(), previous = new T.Vector3(), velocity = new T.Vector3();
  const outboundAxis = new T.Vector3(), home = new T.Vector3(), homeward = new T.Vector3();
  const aimPoint = new T.Vector3(), worldUp = new T.Vector3(0, 1, 0);
  let width = 1, viewHeight = 1, azimuth = .22, elevation = .245, wantedAzimuth = azimuth, wantedElevation = elevation;
  let hovered = false, usePointerAim = false, current = 0, shots = 0, tosses = 0, totalPoints = 0, toastUntil = 0;
  let phase: 'ready' | 'flight' | 'lift' | 'fall' | 'return' = 'ready';
  let phaseStart = 0, grabbed: Goat | undefined, locked: Goat | undefined, rainbowLocked = false, santaLocked = false, supermanLocked = false, returning = false;
  let flightToss: ReturnType<typeof tossFor>;
  let tossView: { mount: T.Object3D; point: T.Vector3; subjectHeight: number; until?: number } | undefined;
  const launchOffset = 18, maxFlightDistance = defaultHawk.flightSpeed * 2.8;
  const maxAimDistance = launchOffset + maxFlightDistance;
  const farSide = 80 * terrainWidthScale;
  let fallApex = 0;
  const pad = (n: number) => String(n).padStart(2, '0');
  const lineup = [
    [-.82, 38, 'light'], [-.44, 22, 'standard'], [-.44, 46, 'light'], [.08, 29, 'giant'],
    [.44, 14, 'heavy'], [.73, 40, 'standard'], [1.03, 26, 'heavy'], [1.35, 46, 'standard'],
  ] as const;
  const placement = random(Math.imul(rangeNumber, 6113));
  const starts = lineup.map(([angle, radius, kind]) => [
    rangeNumber === 1 ? angle : angle + (placement() - .5) * .35,
    rangeNumber === 1 ? radius : radius + (placement() - .5) * 8,
    kind === 'giant' && !rules.upgrades ? 'standard' : kind,
  ] as const);
  type Goat = ReturnType<typeof goat> & {
    walk: ReturnType<typeof createGoatWalk>; offset: number; index: number; alive: boolean;
    shade: T.Mesh; profile: GoatProfile; tossesByHawk: ReturnType<typeof tossFor>[];
  };
  const carryHeight = (g: Goat) => 2.1 * g.profile.size;
  const tossFocusPoint = (g: Goat, point = new T.Vector3()) => {
    point.copy(g.group.position).y += 1.15 * g.profile.size;
    return point;
  };
  const goats: Goat[] = starts.map(([angle, radius, kind], index) => {
    const profile = goatClasses[kind], tossesByHawk = roster.map(h => tossFor(h.profile, profile));
    const model = goat(profile), shade = shadow();
    shade.scale.setScalar(profile.size);
    scene.add(model.group, shade);
    const angularSpeed = (.047 + rng() * .029) * (1 - .18 * (profile.size - 1)) * (index % 2 ? 1 : -1);
    const offset = rng() * 6.28;
    const walk = createGoatWalk({
      angle, radius: radius * terrainWidthScale, angularSpeed, sway: 2.1 * terrainWidthScale, offset,
      floor: elevationRange.floor, summit: elevationRange.summitPoint, firstSummit: index === 4,
    }, height, random(Math.imul(rangeNumber, 5939) + index * 269));
    return { ...model, profile, tossesByHawk, walk, index, shade, offset, alive: true };
  });
  function setGoatShadow(goat: Goat, casts: boolean) {
    goat.group.traverse(part => { if (part instanceof T.Mesh) part.castShadow = casts; });
    renderer.shadowMap.needsUpdate = true;
  }
  const tossGoal = goats.filter(g => g.tossesByHawk.some(Boolean)).length;
  const tossWithActiveHawk = (g: Goat) => g.tossesByHawk[activeHawk.index];
  el('toss-goal').textContent = ` / ${pad(tossGoal)}`;

  const spray = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .75, flatShading: true }), 360);
  spray.name = 'impact-debris';
  spray.frustumCulled = false;
  spray.count = 0;
  scene.add(spray);
  const gibColors = ['#a6232d', '#7d161e', '#d33936', '#ee7357', '#c65351', '#bb7a6a'].map(c => new T.Color(c));
  const sleighColors = ['#8c221f', '#d6a153', '#603e2c', '#40191c'].map(c => new T.Color(c));
  const costumeColors = ['#155bcc', '#d22032', '#ffca41'].map(c => new T.Color(c));
  const dummy = new T.Object3D();
  const bits: { p: T.Vector3; v: T.Vector3; size: number; spin: number; long: number; stainOnLanding: boolean }[] = [];
  const splatGeo = new T.CircleGeometry(1, 10);
  const stainMat = new T.MeshBasicMaterial({ color: '#7e2427', transparent: true, opacity: .83, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const stains: T.Mesh[] = [];
  const streak = new T.Mesh(new T.CylinderGeometry(.09, .016, 1, 5), new T.MeshBasicMaterial({ color: '#f2edbb', transparent: true, opacity: .68, depthWrite: false }));
  scene.add(streak);

  const statusText = status.querySelector('b')!;
  function activateHawk(next: typeof activeHawk) {
    activeHawk.idle.group.visible = false;
    activeHawk = next;
    activeHawk.idle.group.visible = true;
    if (!next.profile.limited) lastPermanentHawk = next;
    touchAim = undefined;
    updateStamina();
  }

  function selectHawk(index: number) {
    const next = roster[index];
    if (rangeFinished || !next || next === activeHawk || activeHawk.bird.group.visible || dialog.open) return;
    if (next.profile.limited && next.stamina.available(performance.now()) < 1) return;
    activateHawk(next);
  }

  function updateStamina(now = performance.now()) {
    const swappingLocked = rangeFinished || activeHawk.bird.group.visible;
    for (const h of roster) {
      const available = h.stamina.available(now), flights = Math.floor(available);
      const recovering = !h.profile.limited && !h.bird.group.visible && flights === 0;
      const seconds = recovering ? Math.ceil((1 - available) * h.stamina.rechargeMsPerBar / 1000) : 0;
      h.card.hidden = Boolean(h.profile.limited && flights === 0 && h !== activeHawk);
      const readout = recovering ? `NEXT ${seconds}s` : `${flights} / ${h.stamina.capacity}`;
      if (h.readout.textContent !== readout) h.readout.textContent = readout;
      h.card.classList.toggle('selected', h === activeHawk);
      h.card.classList.toggle('low', flights === 0);
      h.button.disabled = swappingLocked;
      const pressed = String(h === activeHawk);
      if (h.button.getAttribute('aria-pressed') !== pressed) h.button.setAttribute('aria-pressed', pressed);
      if (h.lastStamina !== available) {
        h.lastStamina = available;
        h.meter.setAttribute('aria-valuenow', String(Number(available.toFixed(2))));
        h.bars.forEach((bar, i) => bar.style.setProperty('--fill', `${T.MathUtils.clamp(available - i, 0, 1) * 100}%`));
      }
      const valueText = recovering ? `Next flight in ${seconds} seconds` : `${flights} of ${h.stamina.capacity} flights available`;
      if (h.meter.getAttribute('aria-valuetext') !== valueText) h.meter.setAttribute('aria-valuetext', valueText);
      if (h === activeHawk) {
        status.classList.toggle('busy', phase !== 'ready' || recovering);
        if (!rangeFinished && phase === 'ready') {
          const text = recovering ? 'RECOVERING STAMINA' : 'HAWK READY';
          if (statusText.textContent !== text) statusText.textContent = text;
        }
      }
    }
  }

  function setPhase(next: typeof phase, text: string) {
    phase = next; phaseStart = current;
    if (next !== 'ready' || rangeFinished) statusText.textContent = text;
    updateStamina();
  }

  function showClock(seconds: number) {
    const label = clockLabel(seconds);
    if (rangeTimer.textContent !== label) rangeTimer.textContent = label;
    rangeTimer.classList.toggle('urgent', seconds <= 15);
  }

  function finishRange(timedOut: boolean) {
    if (rangeFinished) return;
    rangeFinished = true;
    santaLaugh.pause();
    const heading = timedOut ? 'TIME’S UP' : 'RANGE CLEARED';
    if (timedOut) {
      showClock(0);
      activeHawk.bird.group.visible = false;
      renderer.shadowMap.needsUpdate = true;
      activeHawk.stamina.perch(performance.now());
      returning = false; tossView = undefined; flightToss = undefined;
      if (grabbed) {
        const p = grabbed.group.position;
        p.y = height(p.x, p.z);
        grabbed.group.rotation.x = grabbed.group.rotation.z = 0;
        grabbed.shade.visible = true;
        setGoatShadow(grabbed, false);
        grabbed = undefined;
      }
      streak.visible = false; rainbowTrail.clear();
      lastBleat?.pause();
    }
    setPhase('ready', heading);
    scoreReveal.hide();
    toastUntil = 0; toast.classList.remove('show');
    el('range-clear-heading').textContent = heading;
    finalScore.textContent = totalScore.textContent;
    const qualified = totalPoints >= rules.targetScore;
    rangeResult.textContent = qualified
      ? `TARGET MET · ${rules.targetScore.toLocaleString('en-US')} PTS`
      : `${(rules.targetScore - totalPoints).toLocaleString('en-US')} MORE POINTS NEEDED`;
    nextRange.hidden = !qualified;
    retryRange.hidden = qualified;
    rangeClear.hidden = false;
    (qualified ? nextRange : retryRange).focus({ preventScroll: true });
  }

  function updateRangeClock(now: number) {
    if (rangeFinished) return;
    const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
    showClock(seconds);
    if (seconds === 0) finishRange(true);
  }

  function notify(text: string) {
    toast.textContent = text; toast.classList.add('show'); toastUntil = current + 2;
  }

  function addStain(x: number, z: number, size: number) {
    const stain = new T.Mesh(splatGeo, stainMat);
    const y = height(x, z), gradient = new T.Vector3(y - height(x + .25, z), .25, y - height(x, z + .25));
    stain.position.set(x, y + .09, z);
    stain.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), gradient.normalize());
    stain.scale.set(size, size * .64, 1);
    stains.push(stain); scene.add(stain);
  }

  type BurstOptions = { count?: number; scale?: number; colors?: T.Color[]; drift?: T.Vector3 };
  function spawnBurst(point: T.Vector3, { count = 84, scale = 1, colors = gibColors, drift }: BurstOptions = {}) {
    for (let i = 0; i < count; i++) {
      const a = fxRng() * 6.28, strength = (1.8 + fxRng() * 10) * scale;
      const p = point.clone().add(new T.Vector3(Math.sin(a) * .29, .33 + fxRng() * .39, Math.cos(a) * .29));
      const v = new T.Vector3(Math.sin(a) * strength, (drift ? -4 : 2) + fxRng() * 12, Math.cos(a) * strength);
      if (drift) v.addScaledVector(drift, .48);
      const big = i < Math.ceil(count * .21);
      spray.setColorAt(bits.length, colors[i % colors.length]);
      bits.push({ p, v, size: (big ? .21 + fxRng() * .38 : .06 + fxRng() * .15) * scale,
        spin: fxRng() * 14, long: big ? 1.8 + fxRng() * 1.3 : 1, stainOnLanding: Boolean(drift && colors === gibColors && i < 3) });
    }
    spray.count = bits.length;
    if (spray.instanceColor) spray.instanceColor.needsUpdate = true;
    if (!drift) for (let i = 0; i < 12; i++) {
      const x = point.x + (fxRng() - .5) * 5.4, z = point.z + (fxRng() - .5) * 5.4;
      addStain(x, z, i === 0 ? 1.6 : .14 + fxRng() * .69);
    }
  }

  function resize() {
    width = viewport.clientWidth; viewHeight = Math.max(1, viewport.clientHeight);
    camera.aspect = Math.max(.25, width / viewHeight);
    const narrow = camera.aspect < 1;
    camera.fov = narrow ? 44 : 34;
    camera.updateProjectionMatrix(); renderer.setSize(width, viewHeight, false);
    portraitCamera.aspect = camera.aspect; portraitCamera.fov = camera.fov;
    portraitCamera.updateProjectionMatrix();
    hawkCamera.aspect = camera.aspect; hawkCamera.fov = narrow ? 72 : 65;
    hawkCamera.updateProjectionMatrix();
    const portraitDepth = 8.5, halfHeight = portraitDepth * Math.tan(T.MathUtils.degToRad(camera.fov * .5));
    for (const { idle } of roster) {
      idle.group.position.set(halfHeight * camera.aspect * (narrow ? -.04 : .43), -halfHeight * (narrow ? .76 : .8), -portraitDepth);
      idle.group.scale.setScalar(halfHeight * (narrow ? .215 : .25));
    }
  }
  new ResizeObserver(resize).observe(viewport); resize();

  function reset(initial = false) {
    current = 0; shots = 0; tosses = 0; totalPoints = 0; grabbed = undefined; locked = undefined; returning = false;
    flightToss = undefined; tossView = undefined;
    const now = performance.now();
    rangeFinished = false; deadline = now + rules.seconds * 1000;
    showClock(rules.seconds);
    for (const h of roster) {
      h.stamina.reset(now, h.profile.limited ? 0 : h.stamina.capacity);
      h.bird.group.visible = false;
    }
    if (activeHawk.profile.limited) activateHawk(lastPermanentHawk);
    ambient.collectRainbow(); santa.reset(); superman.reset(); santaLaugh.pause(); rainbowTrail.clear(); lastBleat?.pause();
    toastUntil = 0; toast.classList.remove('show'); bits.length = 0; spray.count = 0;
    for (const stain of stains) scene.remove(stain);
    stains.length = 0; streak.visible = false;
    goats.forEach(g => {
      g.alive = true; g.group.visible = true; g.walk(0, g.group.position); g.group.rotation.set(0, 0, 0);
      setGoatShadow(g, false);
    });
    tossesLabel.textContent = shotsLabel.textContent = '00'; totalScore.textContent = '0';
    landedScore.textContent = '—'; scoreDistance.textContent = 'NO TOSSES YET'; fallScore.hidden = true;
    scoreReveal.hide(); rangeClear.hidden = true;
    wantedAzimuth = azimuth = .22; wantedElevation = elevation = .245;
    aim.set(.5, .52); usePointerAim = false; touchAim = undefined; nightAnchor = undefined;
    setPhase('ready', 'HAWK READY');
    if (!initial) notify('RANGE RESTOCKED');
  }
  el('reset').addEventListener('click', () => reset());
  retryRange.addEventListener('click', () => { reset(); viewport.focus({ preventScroll: true }); });
  nextRange.addEventListener('click', () => {
    if (!rangeFinished || totalPoints < rules.targetScore) return;
    const url = new URL(location.href);
    url.searchParams.set('range', String(rangeNumber + 1));
    location.assign(url);
  });

  function terrainAim(out: T.Vector3) {
    for (let t = launchOffset; t <= maxAimDistance; t += .6) {
      ray.ray.at(t, out);
      if (out.y <= height(out.x, out.z)) return;
    }
    ray.ray.at(maxAimDistance, out);
  }

  function pinNightAim(replace = false) {
    if (!nightMode || (nightAnchor && !replace)) return;
    const ax = usePointerAim ? aim.x : .5, ay = usePointerAim ? aim.y : .52;
    ray.setFromCamera(new T.Vector2(ax * 2 - 1, 1 - ay * 2), camera);
    nightAnchor ??= new T.Vector3();
    terrainAim(nightAnchor);
  }

  function pointer(e: PointerEvent) {
    const box = viewport.getBoundingClientRect();
    aim.set(T.MathUtils.clamp((e.clientX - box.left) / width, 0, 1), T.MathUtils.clamp((e.clientY - box.top) / viewHeight, 0, 1));
    usePointerAim = true;
  }
  let drag: { id: number; x: number; y: number; az: number; elev: number; moved: boolean } | undefined;
  viewport.addEventListener('pointerenter', e => { hovered = true; if (!drag) pointer(e); });
  viewport.addEventListener('pointerleave', () => { hovered = false; });
  viewport.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    pointer(e); pinNightAim(true); viewport.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, az: wantedAzimuth, elev: wantedElevation, moved: false };
  });
  viewport.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (!drag) { pointer(e); nightAnchor = undefined; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) {
      viewport.classList.add('dragging');
      wantedAzimuth = drag.az - dx * .006;
      wantedElevation = T.MathUtils.clamp(drag.elev + dy * .004, .07, .7);
      usePointerAim = false; touchAim = undefined;
    }
  });
  function endDrag(e: PointerEvent, cancelled = false) {
    if (drag?.id !== e.pointerId) return;
    if (!cancelled && !drag.moved) {
      pointer(e);
      if (e.pointerType !== 'touch') launch();
      else if (touchAim && Math.hypot(e.clientX - touchAim.x, e.clientY - touchAim.y) <= 30) launch();
      else touchAim = { x: e.clientX, y: e.clientY };
    }
    drag = undefined; viewport.classList.remove('dragging');
  }
  viewport.addEventListener('pointerup', e => endDrag(e));
  viewport.addEventListener('pointercancel', e => endDrag(e, true));
  viewport.addEventListener('lostpointercapture', e => endDrag(e, true));
  function orbit(angle: number) { pinNightAim(); wantedAzimuth += angle; usePointerAim = false; touchAim = undefined; }
  el('orbit-left').addEventListener('click', () => orbit(-.29));
  el('orbit-right').addEventListener('click', () => orbit(.29));
  window.addEventListener('keydown', e => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.target === volumeSlider) return;
    if (!e.repeat && e.key.toLowerCase() === 'h') { e.preventDefault(); toggleHawkView(); }
    if (!e.repeat && /^[1-9]$/.test(e.key)) selectHawk(Number(e.key) - 1);
    if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLElement && e.target.closest('button, a'))) { e.preventDefault(); launch(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); orbit(e.key === 'ArrowLeft' ? -.12 : .12); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); pinNightAim(); usePointerAim = false; touchAim = undefined;
      wantedElevation = T.MathUtils.clamp(wantedElevation + (e.key === 'ArrowUp' ? .075 : -.075), .07, .7);
    }
  });

  function goatPoint(g: Goat, elapsed: number, out: T.Vector3) {
    return g.walk(current + elapsed, out);
  }

  function visible(point: T.Vector3, view = camera) {
    const distance = view.position.distanceTo(point);
    for (let t = 2; t < distance - 2.2; t += 2.25) {
      probe.copy(view.position).lerp(point, t / distance);
      if (probe.y < height(probe.x, probe.z) + .10) return false;
    }
    return true;
  }

  function updateSantaAudio(view: T.PerspectiveCamera) {
    if (rangeFinished || !effectiveVolume() || audio?.state !== 'running' || document.hidden) return;
    if (santa.takeLaugh(point => {
      target.copy(point).project(view);
      return target.z >= -1 && target.z <= 1 && Math.abs(target.x) < .82 && Math.abs(target.y) < .94 && visible(point, view);
    })) playRecording(santaLaugh);
  }

  function selectTarget() {
    const ax = usePointerAim ? aim.x : .5, ay = usePointerAim ? aim.y : .52;
    const px = ax * width, py = ay * viewHeight;
    let best = 34; locked = undefined; rainbowLocked = false; santaLocked = false; supermanLocked = false;
    for (const g of goats) {
      if (!g.alive || g === grabbed) continue;
      v.copy(g.group.position).y += 1.27 * g.profile.size;
      if (!visible(v)) continue;
      target.copy(v).project(camera);
      if (target.z > 1 || target.z < -1 || Math.abs(target.x) > .97 || Math.abs(target.y) > .94) continue;
      const gx = (target.x * .5 + .5) * width, gy = (.5 - target.y * .5) * viewHeight;
      const distance = Math.hypot(gx - px, gy - py);
      if (distance < best) { best = distance; locked = g; }
    }
    const rare = ambient.rainbow;
    if (rare && visible(rare.group.position)) {
      target.copy(rare.group.position).project(camera);
      if (target.z >= -1 && target.z <= 1 && Math.abs(target.x) < .97 && Math.abs(target.y) < .94) {
        const x = (.5 + target.x * .5) * width, y = (.5 - target.y * .5) * viewHeight;
        rainbowLocked = Math.hypot(x - px, y - py) < best;
        if (rainbowLocked) { best = Math.hypot(x - px, y - py); locked = undefined; }
      }
    }
    if (santa.aimPoint(0, v) && visible(v)) {
      target.copy(v).project(camera);
      if (target.z >= -1 && target.z <= 1 && Math.abs(target.x) < .97 && Math.abs(target.y) < .94) {
        const x = (.5 + target.x * .5) * width, y = (.5 - target.y * .5) * viewHeight;
        santaLocked = Math.hypot(x - px, y - py) < best;
        if (santaLocked) { locked = undefined; rainbowLocked = false; }
      }
    } else if (superman.aimPoint(0, v) && visible(v)) {
      target.copy(v).project(camera);
      if (target.z >= -1 && target.z <= 1 && Math.abs(target.x) < .97 && Math.abs(target.y) < .94) {
        const x = (.5 + target.x * .5) * width, y = (.5 - target.y * .5) * viewHeight;
        supermanLocked = Math.hypot(x - px, y - py) < best;
        if (supermanLocked) { locked = undefined; rainbowLocked = false; }
      }
    }
    return { ax, ay, px, py };
  }

  function launch() {
    const { stamina, bird, profile } = activeHawk;
    const now = performance.now();
    updateRangeClock(now);
    if (rangeFinished || phase !== 'ready' || dialog.open || !stamina.launch(now)) return;
    touchAim = undefined; tossView = undefined;
    const { ax, ay } = selectTarget();
    ray.setFromCamera(new T.Vector2(ax * 2 - 1, 1 - ay * 2), camera);
    const origin = bird.group.position;
    camera.getWorldDirection(forward); right.crossVectors(forward, worldUp).normalize(); up.crossVectors(right, forward).normalize();
    origin.copy(ray.ray.origin).addScaledVector(ray.ray.direction, launchOffset).addScaledVector(up, -3).addScaledVector(right, 2.8);
    const rare = ambient.rainbow;
    const featured = supermanLocked ? superman : santaLocked ? santa : undefined;
    if (featured?.aimPoint(0, aimPoint)) {
      for (let i = 0; i < 3; i++) featured.aimPoint(aimPoint.distanceTo(origin) / profile.flightSpeed, aimPoint);
    } else if (rainbowLocked && rare) {
      let travel = rare.group.position.distanceTo(origin) / profile.flightSpeed;
      for (let i = 0; i < 3; i++) {
        aimPoint.lerpVectors(rare.path.start, rare.path.end, Math.min(1, (rare.time + travel) / rare.path.duration));
        travel = aimPoint.distanceTo(origin) / profile.flightSpeed;
      }
    } else if (locked) {
      let travel = locked.group.position.distanceTo(origin) / profile.flightSpeed;
      for (let i = 0; i < 3; i++) {
        goatPoint(locked, travel, aimPoint).y += 1.12 * locked.profile.size;
        travel = aimPoint.distanceTo(origin) / profile.flightSpeed;
      }
    } else {
      terrainAim(aimPoint);
    }
    direction.subVectors(aimPoint, origin).normalize();
    outboundAxis.set(-camera.position.x, 0, -camera.position.z).normalize();
    bird.group.lookAt(v.copy(origin).add(direction));
    bird.group.visible = true;
    shots++; shotsLabel.textContent = pad(shots);
    cue('launch'); setPhase('flight', 'HAWK IN FLIGHT');
  }

  function addPoints(points: number) {
    totalPoints += points;
    totalScore.textContent = totalPoints.toLocaleString('en-US');
  }

  function readyHawk() {
    if (!rangeFinished) setPhase('ready', 'HAWK READY');
  }

  function recallHawk(message?: string, sound: 'miss' | 'bonus' | 'land' = 'miss') {
    returning = true; streak.visible = false;
    if (message) {
      setPhase('return', 'RECALLING HAWK');
      notify(message); cue(sound);
    }
  }

  function updateReturn(dt: number) {
    if (!returning) return;
    const { bird, profile, stamina } = activeHawk;
    const pos = bird.group.position;
    camera.getWorldDirection(forward); right.crossVectors(forward, worldUp).normalize();
    home.copy(camera.position).addScaledVector(forward, launchOffset).addScaledVector(right, 2.8);
    const distance = home.distanceTo(pos), step = profile.returnSpeed * dt;
    if (distance <= step + .5) {
      returning = false; bird.group.visible = false;
      renderer.shadowMap.needsUpdate = true;
      const now = performance.now();
      stamina.perch(now);
      if (profile.limited && stamina.available(now) < 1) activateHawk(lastPermanentHawk);
      if (phase === 'return') readyHawk();
      return;
    }
    homeward.subVectors(home, pos);
    // A player can orbit mid-flight. Climb over any ridge between the hawk and its moving destination.
    for (let ahead = 3; ahead < distance; ahead += 4) {
      const t = ahead / distance;
      probe.copy(pos).lerp(home, t);
      const clearance = height(probe.x, probe.z) + 2.4;
      homeward.y = Math.max(homeward.y, (clearance - pos.y) / t);
    }
    pos.addScaledVector(homeward.normalize(), step);
    pos.y = Math.max(pos.y, height(pos.x, pos.z) + .6);
    bird.group.lookAt(v.copy(pos).add(homeward));
  }

  const segment = new T.Line3();
  function updateFlight(dt: number) {
    const { bird, profile } = activeHawk;
    const pos = bird.group.position, elapsed = current - phaseStart;
    const wingSpeed = phase === 'lift' && grabbed ? 15 + 9 * grabbed.profile.weightKg / profile.liftCapacityKg : returning ? 19 : 14;
    bird.wingPivots.forEach((wing, i) => { wing.rotation.z = Math.sin(current * wingSpeed) * (i === 0 ? 1 : -1) * .25; });
    streak.visible = phase === 'flight' && profile.appearance !== 'rainbow';
    if (phase === 'flight') {
      previous.copy(pos);
      const step = dt * profile.flightSpeed, samples = Math.max(1, Math.ceil(step / .55));
      let terrainHit = false;
      for (let i = 1; i <= samples; i++) {
        pos.copy(previous).addScaledVector(direction, step * i / samples);
        if (pos.y <= height(pos.x, pos.z) + .4) { terrainHit = true; break; }
      }
      segment.set(previous, pos);
      streak.scale.y = Math.min(5.8, elapsed * profile.flightSpeed);
      streak.position.copy(pos).addScaledVector(direction, -streak.scale.y * .66); streak.quaternion.setFromUnitVectors(worldUp, direction);
      if (santa.aimPoint(0, target) && segment.closestPointToPoint(target, true, v).distanceToSquared(target) < 1.65 ** 2) {
        const crash = santa.claim();
        if (crash) {
          pos.copy(v);
          santaLaugh.pause();
          bits.length = 0;
          spawnBurst(crash.santa, { count: 94, scale: 1.26, drift: crash.drift });
          spawnBurst(crash.sleigh, { count: 60, scale: 1.15, colors: sleighColors, drift: crash.drift });
          for (const deer of crash.reindeer) spawnBurst(deer, { count: 43, scale: .98, drift: crash.drift });
          addPoints(santaBonus);
          recallHawk(`SANTA BONUS · +${santaBonus.toLocaleString('en-US')} PTS`, 'land');
          return;
        }
      }
      if (superman.aimPoint(0, target) && segment.closestPointToPoint(target, true, v).distanceToSquared(target) < 1.85 ** 2) {
        const crash = superman.claim();
        if (crash) {
          pos.copy(v);
          bits.length = 0;
          spawnBurst(crash.point, { count: 104, scale: 1.28, drift: crash.drift });
          spawnBurst(crash.point, { count: 30, scale: .86, colors: costumeColors, drift: crash.drift });
          addPoints(supermanBonus);
          recallHawk(`SUPERMAN BONUS · +${supermanBonus.toLocaleString('en-US')} PTS`, 'land');
          return;
        }
      }
      const rare = ambient.rainbow;
      if (rare && segment.closestPointToPoint(rare.group.position, true, v).distanceToSquared(rare.group.position) < 3.6 ** 2) {
        pos.copy(v);
        ambient.collectRainbow();
        bonusHawk?.stamina.reset(performance.now());
        recallHawk(bonusHawk ? 'RAINBOW HAWK UNLOCKED · 2 FLIGHTS' : 'RAINBOW HAWK AVAILABLE FROM RANGE 03', 'bonus');
        return;
      }
      for (const g of goats) {
        if (!g.alive) continue;
        target.copy(g.group.position).y += 1.12 * g.profile.size;
        segment.closestPointToPoint(target, true, v);
        if (v.distanceToSquared(target) > (1.95 * g.profile.size) ** 2) continue;
        const toss = tossWithActiveHawk(g);
        if (!toss) {
          pos.copy(v);
          recallHawk('TOO HEAVY · NEEDS A STRONGER HAWK');
          return;
        }
        flightToss = toss;
        grabbed = g; g.shade.visible = false;
        setGoatShadow(g, true);
        pos.copy(g.group.position).y += carryHeight(g) + grabClearance;
        tossView = { mount: bird.group, point: tossFocusPoint(g), subjectHeight: 3 * g.profile.size };
        setPhase('lift', `G-${pad(g.index + 1)} GRABBED`); cue('bleat');
        return;
      }
      if (terrainHit) recallHawk('MISSED · HIT THE MOUNTAIN');
      else if (pos.dot(outboundAxis) >= farSide || elapsed * profile.flightSpeed >= maxFlightDistance) recallHawk('MISSED · FLEW PAST THE RANGE');
    } else if (phase === 'lift' && grabbed && flightToss) {
      const { liftDuration, liftSpeed, liftAcceleration, throwSpeed, tossSpeed, tossRise } = flightToss;
      const from = Math.max(0, elapsed - dt), until = Math.min(elapsed, liftDuration);
      const liftDt = until - from;
      pos.y += liftDt * (liftSpeed + liftAcceleration * (from + until) * .5);
      pos.x += direction.x * liftDt * 7;
      pos.z += direction.z * liftDt * 7;
      bird.group.lookAt(v.copy(pos).addScaledVector(direction, 1).addScaledVector(worldUp, .6));
      grabbed.group.position.copy(pos).y -= carryHeight(grabbed);
      grabbed.group.rotation.x = Math.sin(elapsed * 12) * .24;
      if (tossView) tossFocusPoint(grabbed, tossView.point);
      if (elapsed >= liftDuration) {
        v.set(pos.x, 0, pos.z).normalize();
        velocity.copy(v).multiplyScalar(throwSpeed); velocity.y = tossSpeed;
        fallApex = grabbed.group.position.y + tossRise;
        setPhase('fall', 'GOAT AIRBORNE');
        recallHawk();
      }
    } else if (phase === 'fall' && grabbed && flightToss) {
      const model = grabbed.group, p = model.position;
      p.addScaledVector(velocity, dt); p.y -= .5 * goatGravity * dt ** 2; velocity.y -= goatGravity * dt;
      model.rotation.x += dt * 5.6; model.rotation.z += dt * 3.1; model.rotation.y += dt * 1.7;
      if (tossView) tossFocusPoint(grabbed, tossView.point);
      const ground = height(p.x, p.z);
      if (p.y <= ground + .45 * grabbed.profile.size && velocity.y < 0) {
        if (tossView) {
          tossView.point.set(p.x, ground + .85, p.z);
          tossView.subjectHeight = Math.max(3.5, tossView.subjectHeight);
          tossView.until = current + .85;
        }
        const points = pointsForDrop(grabbed.profile, fallApex - ground);
        // Judge a high toss against that goat class's ideal summit-to-floor drop.
        const theoreticalMaximum = pointsForDrop(grabbed.profile, terrainRelief + flightToss.apexGain);
        addPoints(points);
        landedScore.textContent = String(points);
        scoreDistance.textContent = `${(points / grabbed.profile.pointsPerMeter).toFixed(1)} M FALL`;
        p.y = ground; bits.length = 0; spawnBurst(p);
        setGoatShadow(grabbed, false);
        grabbed.alive = false; model.visible = false; grabbed = undefined; flightToss = undefined;
        tosses++; tossesLabel.textContent = pad(tosses); cue('land');
        if (tosses === tossGoal) finishRange(false);
        else {
          if (returning) setPhase('return', 'RECALLING HAWK');
          else readyHawk();
          scoreReveal.show(points, theoreticalMaximum);
          notify('DIRECT HIT · GOAT TOSSED');
        }
      }
    }
  }

  function updateFallScore(view: T.PerspectiveCamera) {
    if (phase !== 'fall' || !grabbed) { fallScore.hidden = true; return; }
    const p = grabbed.group.position;
    target.copy(p).y += 1.2 * grabbed.profile.size;
    if (!visible(target, view)) { fallScore.hidden = true; return; }
    target.project(view);
    fallScore.hidden = target.z < -1 || target.z > 1 || Math.abs(target.x) > 1 || Math.abs(target.y) > 1;
    if (fallScore.hidden) return;
    const points = velocity.y < 0 ? pointsForDrop(grabbed.profile, fallApex - p.y) : 0;
    const label = `+${points}`;
    if (fallScore.textContent !== label) fallScore.textContent = label;
    const x = (.5 + target.x * .5) * width;
    fallScore.style.left = `${Math.min(width - 66, x + 16)}px`;
    fallScore.style.top = `${Math.max(15, (.5 - target.y * .5) * viewHeight - 9)}px`;
  }

  reset(true);
  const goatHeading = new T.Vector3();
  let last = performance.now();
  renderer.setAnimationLoop(time => {
    const dt = Math.min(.036, Math.max(0, (time - last) / 1000)); last = time; current += dt;
    const damp = 1 - Math.exp(-14 * dt);
    azimuth += (wantedAzimuth - azimuth) * damp; elevation += (wantedElevation - elevation) * damp;
    const distance = camera.aspect < 1 ? 234 : 183.6;
    camera.position.set(Math.sin(azimuth) * Math.cos(elevation) * distance, 23 + Math.sin(elevation) * distance, Math.cos(azimuth) * Math.cos(elevation) * distance);
    camera.lookAt(0, camera.aspect < 1 ? 29 : 25, 0); camera.updateMatrixWorld();
    bearing.textContent = `${String((Math.round(T.MathUtils.radToDeg(azimuth)) % 360 + 360) % 360).padStart(3, '0')}°`;
    updateRangeClock(performance.now());
    for (const g of goats) {
      if (rangeFinished || !g.alive || g === grabbed) continue;
      goatPoint(g, 0, g.group.position);
      goatPoint(g, .07, goatHeading).sub(g.group.position);
      const pace = Math.hypot(goatHeading.x, goatHeading.z) / .07;
      if (pace > .04) g.group.rotation.y = Math.atan2(goatHeading.x, goatHeading.z);
      g.shade.visible = true; g.shade.position.copy(g.group.position).y += .075;
      const stride = .33 * Math.min(1, pace / 2);
      g.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(current * 6.8 + g.offset + (i === 0 || i === 3 ? 0 : Math.PI)) * stride; });
    }
    if (!rangeFinished) {
      ambient.update(dt, camera.position, rules.upgrades);
      santa.update(dt, snowfall.flakes.visible, camera.position);
      superman.update(dt, !nightMode && !snowfall.flakes.visible, camera.position);
      updateFlight(dt);
    }
    updateReturn(dt);
    const flying = activeHawk.bird.group.visible;
    if (tossView?.until !== undefined && current >= tossView.until) tossView = undefined;
    const watchedToss = hawkView ? tossView : undefined;
    const riding = hawkView && (flying || watchedToss !== undefined);
    const view = riding ? hawkCamera : camera;
    if (riding) {
      placeHawkCamera(hawkCamera, watchedToss?.mount ?? activeHawk.bird.group);
      aimHawkCamera(hawkCamera, camera.aspect < 1 ? 72 : 65, watchedToss?.point, watchedToss?.subjectHeight);
    }
    hawkOverlay.hidden = !hawkView || riding;
    if (hawkOverlay.dataset.hawk !== activeHawk.profile.appearance) hawkOverlay.dataset.hawk = activeHawk.profile.appearance;
    const rainbowFlying = activeHawk.profile.appearance === 'rainbow' && flying;
    rainbowTrail.update(time / 1000, rainbowFlying ? activeHawk.bird.group.position : undefined, view.position);
    updateStamina();
    updateFallScore(view);
    bits.forEach((bit, i) => {
      bit.p.addScaledVector(bit.v, dt); bit.v.y -= 21 * dt;
      const ground = height(bit.p.x, bit.p.z) + .085;
      if (bit.p.y < ground) {
        if (bit.stainOnLanding) { addStain(bit.p.x, bit.p.z, bit.size * 1.5); bit.stainOnLanding = false; }
        bit.p.y = ground; bit.v.y = Math.max(0, -.21 * bit.v.y - .43); bit.v.x *= .79; bit.v.z *= .79;
      }
      dummy.position.copy(bit.p); dummy.rotation.set(bit.spin + bit.p.x * .5, bit.spin, bit.p.z * .5);
      dummy.scale.set(bit.size * bit.long, bit.size, bit.size * .78); dummy.updateMatrix(); spray.setMatrixAt(i, dummy.matrix);
    });
    if (bits.length) spray.instanceMatrix.needsUpdate = true;
    const { ax, ay, px, py } = selectTarget();
    // The light belongs to the perch, even when the rendered view rides on the hawk.
    const spotTarget = watchedToss?.point ?? nightAnchor;
    if (spotTarget) spot.aimAt(camera.position, spotTarget);
    else spot.point(camera, ax * 2 - 1, 1 - ay * 2);
    reticle.style.left = `${px}px`; reticle.style.top = `${py}px`;
    reticle.style.visibility = rangeFinished || riding || drag?.moved || (usePointerAim && !hovered && (aim.x < .025 || aim.x > .975 || aim.y < .025 || aim.y > .975)) ? 'hidden' : 'visible';
    const blocked = Boolean(locked && !tossWithActiveHawk(locked));
    reticle.classList.toggle('locked', Boolean(locked) || rainbowLocked || santaLocked || supermanLocked);
    reticle.classList.toggle('rainbow-lock', rainbowLocked);
    reticle.classList.toggle('blocked', blocked);
    targetLabel.textContent = phase !== 'ready' ? ''
      : supermanLocked ? 'SUPERMAN · +1,500 PTS'
      : santaLocked ? 'SANTA · +1,000 PTS'
      : rainbowLocked ? 'RAINBOW BIRD · IN RANGE'
      : locked ? `G-${pad(locked.index + 1)} · ${locked.profile.weightKg} KG · ${blocked ? 'TOO HEAVY' : locked.profile.name.toUpperCase()}` : '';
    if (toastUntil && current >= toastUntil) { toast.classList.remove('show'); toastUntil = 0; }
    snowfall.update(dt, time / 1000, view.position, viewHeight * renderer.getPixelRatio(), nightMode);
    updateSantaAudio(view);
    if (flying || grabbed) {
      if (!nightMode) {
        if (flying) elevationRange.focusSunShadow(activeHawk.bird.group.position, grabbed?.group.position);
        else if (grabbed) elevationRange.focusSunShadow(grabbed.group.position);
      }
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.clear();
    renderer.render(scene, view);
    if (!flying && !hawkView) {
      activeHawk.idle.update(dt);
      renderer.clearDepth();
      renderer.render(portrait, portraitCamera);
    }
    if (developerMode) frameMeter.sample(time);
  });
}

game();
