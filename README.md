# Goat Tosser

A WebGL arcade game set in a series of alpine ranges. Each range ends when time runs out or all goats are tossed. Meet the score target to advance to a new mountain. Range 01 starts with two minutes; later ranges get shorter and the targets gradually rise. Redtail starts alone; Blackwing, giants, and rare Rainbow Hawk flights appear from Range 03. Light goats fly highest but earn fewer points per meter of vertical drop; heavier goats earn more. Blackwing and the rare Rainbow Hawk can lift the giant; Redtail can’t.

## Run locally

```sh
npm ci
npm run dev
```

You’ll need Node.js 20.19+ or 22.12+, and a browser with WebGL 2. The game uses TypeScript, Vite and Three.js. Scenery and models are generated from geometry or drawn as SVG. The hawk launch, goat pickup and impact, and background wind use recordings. The wind starts on load when the browser allows autoplay, or after the first interaction if autoplay is blocked. The Sound toggle and volume slider affect all audio. The Wind toggle controls just the background wind. These settings are remembered across ranges. See [audio credits](public/audio/CREDITS.md). The splat clips are CC BY-NC 4.0 and must be replaced or separately licensed for commercial use.

## Controls

- **Aim:** Move the pointer over the mountain. A green reticle indicates a goat in range.
- **Launch:** Click the range or press **Space**. On touchscreens, tap to aim, then tap near the reticle again to launch.
- **Orbit:** Drag the range, use the arrow keys, or click the orbit buttons. Up and down change the camera elevation.
- **Switch hawks:** Click a portrait or press **1** for Redtail or **2** for Blackwing. The active hawk must be perched. Hitting a rare rainbow bird unlocks two Rainbow Hawk flights (**3**).
- **Hawk View:** Press **H** or click the eye button near the portraits to toggle first-person flight.
- **Reset:** Use the circular-arrow button in Range Stats to restart the current range. **New Game** in the header returns to Range 01.
- **Night and snow:** The reticle aims a spotlight in the dark. Range 04 introduces snow and shifting winds. Daylight, night, and snow each cycle through three illustrated backdrops as you advance. Hit Santa during a snowy flyby for 1,000 bonus points, or Superman in clear daylight for 1,500. Enable Developer mode from the help dialog to switch lighting, toggle snow, cycle backgrounds, or spawn a rainbow bird.

## Deploy to GitHub Pages

In the GitHub repository, set **Settings → Pages → Source** to **GitHub Actions**. The [Pages workflow](.github/workflows/pages.yml) builds and deploys `dist/` on pushes to `main` or `master`. You can also run it manually from the **Actions** tab. The build uses the Pages base path so assets work on both repository sites and root domains.

## Verify

```sh
npm run build
npx playwright install chromium
npm test
```
