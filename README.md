# Figure Player

A reusable, zero-dependency tool for playing physical exercises as a clean 3D moving **figure** on any static web page, built to be authored and verified by agents.

- **Pure-data moves:** every exercise is a small JSON file of timed **poses** (joint angles in degrees) plus planted **contacts**. Fixed bone lengths mean limbs cannot stretch.
- **Desk Break library built in:** all 435 MIT-licensed exercises from [Desk Break](https://github.com/shlomorsh/desk-break) import directly and play on the same 15-bone skeleton.
- **Agent-first check loop:** one CLI command checks anatomical range of motion, floor penetration, planted contact slide/lift, bone length invariance, and loop seams, and renders a multi-angle **contact sheet** PNG for visual review.
- **Drop-in static player:** one ~81 KB raw (~22 KB gzip) classic script (`dist/figure-player.js`), zero runtime dependencies, works straight from `file://` at 360 CSS px phone width and desktop viewports, honours `prefers-reduced-motion`.
- **Swappable look layer:** changing how the figure is drawn (`ink`, `facet`, `chalk`, or a custom look via `registerLook`) touches zero moves, skeleton math, or player code.

## Pages to open

- [`pages/looks.html`](pages/looks.html) — Compare the three candidate looks side by side in three poses at phone card width beside the Repio spirit reference.
- [`pages/demo.html`](pages/demo.html) — Interactive player covering the 3 custom stretching moves plus all 435 Desk Break moves, with live look/view/speed controls and checker status.

## Quick embed on any static page

```html
<script src="dist/figure-player.js"></script>
<figure-player id="fp" look="ink" controls></figure-player>
<script>
  document.getElementById('fp').move = myMoveJson;
</script>
```

Or mount programmatically:

```js
const player = FigurePlayer.mountPlayer(containerEl, {
  move: myMoveJson,
  look: 'ink',      // 'ink' | 'facet' | 'chalk'
  view: 'auto',     // or 'front' | 'three-quarter' | 'side' | 'floor' | 'upper' | 'head'
  controls: true,
});
```

## CLI commands

```bash
# Run unit tests + 435-move Desk Break corpus verification + custom move checks
npm test

# Rebuild static drop-in bundle (dist/figure-player.js) and demo move catalog
npm run build

# Check any move JSON and generate a multi-angle contact sheet PNG
node cli/check-move.mjs moves/custom/bird-dog.json --out .check/bird-dog.png

# Re-import Desk Break's library from a local checkout
node cli/import-desk-break.mjs /path/to/desk-break
```

## Docs

- [`GLOSSARY.md`](GLOSSARY.md) — Canonical project terms (`figure`, `pose`, `move`, `look`, `player`, `contact`, `contact sheet`).
- [`AUTHORING.md`](AUTHORING.md) — Step-by-step agent authoring guide and verified angle cheat sheet.
- [`docs/adr/0001-projected-2d-engine-over-threejs.md`](docs/adr/0001-projected-2d-engine-over-threejs.md) — Why a projected 3D Canvas 2D engine was chosen over Three.js / WebGL.
- [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) — Desk Break MIT license attribution.
