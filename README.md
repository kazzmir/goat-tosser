# Goat Tosser

A WebGL arcade game set in a procedurally generated alpine range. Toss every goat your hawk can lift, then reset the range to play again. Light goats fly highest but earn fewer points per meter of vertical drop; heavier goats earn more. The giant is beyond the default hawk’s lift capacity.

## Run locally

```sh
npm ci
npm run dev
```

You’ll need Node.js 20.19+ or 22.12+, and a browser with WebGL 2. The game uses TypeScript, Vite and Three.js. All scenery and models are generated from geometry or drawn as SVG; sound effects use Web Audio.

## Controls

- **Aim:** Move the pointer over the mountain. A green reticle indicates a goat in range.
- **Launch:** Click the range or press **Space**. On touchscreens, tap to aim, then tap near the reticle again to launch.
- **Orbit:** Drag the range, use the arrow keys, or click the orbit buttons. Up and down change the camera elevation.
- **Reset:** Use the circular-arrow button in Range Stats.

## Verify

```sh
npm run build
npx playwright install chromium
npm test
```
