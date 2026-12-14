# Posable

Show an exercise on a static page with one script and a JSON move. Posable animates a simple 3D figure, keeps its hands and feet planted where needed and lets you change how it looks. It runs offline with no runtime dependencies.

Start on the [live site](https://posable.thatmike1.dev/) or [open the landing page offline](pages/index.html) to spin a figure and try a two-line embed. Open the [move library](pages/demo.html) to play a move, save an editable copy or export a standalone page. To build a new move from a written description, follow the [authoring guide](AUTHORING.md). An agent can search cues, measure a grip over a whole move and inspect checker results as JSON.

- A **move** is a sequence of timed **poses** with joint angles in degrees and optional **contacts**. The solver keeps all 15 bone lengths fixed.
- One skeleton plays all **456 moves**. That includes adaptations of all 435 [Desk Break](https://github.com/shlomorsh/desk-break) exercises, 16 stretching moves and five strength exercises.
- The **checker** looks for joint-limit errors, sliding contacts, collisions and jumps in motion. It draws a **contact sheet** from two angles. Record and watch a complete cycle to check that the movement matches its cues.
- The **player** runs from `file://` and respects `prefers-reduced-motion`. Use the classic script `dist/posable.js`, or import the typed ES modules. The build reports raw and compressed sizes.
- Switch between two **looks**, `round` (the default) and `blocky`. Add your own with `registerLook()` or supply new colours with `registerPalette()`.
- Mike's stretching page (`ccChat-general/life/stretching`) uses the round look and sandstone palette. Its `figure/vendor.mjs` copies `dist/posable.js` and only the moves the timer uses.

This project was called `figure-player` until 11 Dec 2026. Its current script globals are `Posable` and `POSABLE_MOVES`, and its custom element is `<posable-player>`.

## Pages to open

- [Show the move](pages/index.html) plays six examples. The two silhouettes show earlier points in the same motion. Drag the figure or focus it and use the arrow keys to turn it. Press Home to reset the angle.
- [Teach them a move](pages/index.html#dance) lets you drag or tap the middle dancer’s hands, then play the pose with two partners. Drag the stage to turn all three or use the arrow keys with the stage focused. With a hand focused, use the arrows to move, Enter for the next position or Home to reset.
- [Preview the portfolio section](pages/portfolio.html) shows the same dancers in the portfolio’s layout. The [live portfolio](https://thatmike1.dev/#posable) uses the [same component](portfolio/README.md).
- [Take it with you](pages/index.html#embed) shows the actual player next to the HTML. **Save the script** downloads the player and those six moves together. Paste the HTML into a file in the same folder and open it directly. The snippet keeps the angle you chose.

- [`pages/before-after.html`](pages/before-after.html) plays the 20 timer moves and two foot exercises side by side with the original `e4175d9` player. Scrub, switch figures or choose the same camera angle on both sides. **Auto view** restores each move’s own angle. The original side follows the new pose timing. The six additions play separately.
- [Compare palettes](pages/palettes.html) on both figures in four poses or a single exercise. Filter all eight palettes by light, dark or the two current defaults.
- [Compare figures](pages/looks.html) across eight exercises. Use each figure’s own colours or choose a shared palette. Play both in sync, pause on a frame or return to the key poses.
- [The move library](pages/demo.html) searches all 456 moves offline by name, ID, support, equipment or a phrase from the movement cues. Drag the figure to turn it, pick a pose to pause there, or open a local move JSON file. The checker links a timed finding to its frame. Save a move under **Move data**.

Links such as [the timer’s bird dog](pages/demo.html?move=custom/bird-dog&look=round&palette=sandstone) and [the Desk Break variant](pages/demo.html?move=floor-lying/bird-dog) open exactly that entry. A bare ID prefers the custom version. Selecting a move, figure, angle, speed or palette updates the local link. Files that you open from your computer stay in the tab.

Open **Save or embed this exercise** to download a single playable HTML file with the movement cues, or a 1600 × 1200 PNG of the current frame. To put the exercise on another page, save the player script next to that page and paste the HTML from the same panel. It includes the move, figure, palette, angle and speed. These exports also work with your own JSON files.

## Quick embed on any static page

Load the catalog once. Pick a move by ID, or use `category/id` to choose between variations. A bare ID prefers the custom move.

```html
<script src="dist/demo-moves.js"></script>
<script src="dist/posable.js"></script>
<posable-player move="custom/bird-dog" look="round" palette="sandstone"></posable-player>
```

For a single exercise, put the JSON directly in the tag and skip the catalog. Escape `&`, `<` and single quotes in data as HTML entities.

```html
<script src="dist/posable.js"></script>
<posable-player move='{"name":"Reach","poses":[{},{"arm":[-90,0,0],"hold":1}]}'></posable-player>
```

In JavaScript, assign a move to the element’s `.move` property or mount a player inside any container.

```js
const containerEl = document.body.appendChild(document.createElement('div'));
const player = Posable.mountPlayer(containerEl, {
  move: { name: 'Reach', poses: [{}, { arm: [-90, 0, 0], hold: 1 }] },
  look: 'round',    // 'round' (default) | 'blocky'
  view: 'auto',     // or 'full', 'front', 'three-quarter', 'side', 'floor', 'overhead', 'upper', 'head', 'hands', 'feet', 'focus'
  controls: true,
});
```

The element accepts its `move` before or after it connects. The `move`, `look`, `palette`, `face`, `view`, `paused`, `controls`, `turn` (degrees around the figure) and `speed` (playback multiplier) attributes update a running player. Use `controls="false"` to hide the controls. An unknown ID or invalid JSON clears the old exercise and shows a message. The element reads the catalog from `window.POSABLE_MOVES.moves` and never fetches a URL. The two scripts can use `defer` in either order. If you load new data after the page has finished loading, set the element’s `move` property directly.

Omit autoplay settings to respect the viewer's reduced-motion preference. The built-in clock stops while the player is offscreen or its tab is hidden.

The [strength moves](pages/demo.html?move=strength/hammer-curl&look=round&palette=sandstone) include a hammer curl, a supported row, a seated press, a band pull-apart and a ball squat. Search for `dumbbell` to see which moves use weights.

To add a pair of weights or a band, set `equipment: 'dumbbells'` or `equipment: 'band'` on a move. Both looks draw the grip and follow the wrists. See [holding an object](AUTHORING.md#holding-a-weight-a-band-or-a-ball) for single weights, a ball and how to let go.

A move can start at a custom angle, for example `camera: { azimDeg: -68, elevDeg: 26 }` to see the far ankle of a lying figure four. Choosing a preset such as `side` overrides that angle. Use `player.setView('auto')` to follow the move again.

Choose **Close-up** in the [move library](pages/demo.html?move=standing-pelvic-tilt&view=focus&look=round&palette=sandstone) or use `player.setView('focus')` to see the highlighted area from the move’s own angle. The view stays still even when the highlight changes sides. A move without highlights shows the whole figure.

The player fits the whole motion once so a reaching hand stays in view and a stationary foot stays at the same spot on screen. `head` and `upper` follow the figure's anatomy, including when seated or lying down. For the same framing in a custom renderer, pass `boundsForView(solved, view)` as the `bounds` option to `createCamera`. Passing `solved.overallBounds` still gives a simple box fit.

`mountPlayer` and `player.setMove()` accept a raw move or a previously solved one. Keep the solved version when showing one move in several places. `play()`, `pause()`, `isPlaying()`, `getTime()`, `setTime(seconds)`, `stepPose(1)` and `stepPose(-1)` control playback. `setSpeed(0.5)` plays at half speed, negative values reverse it and zero pauses. `setAngle(azimuth, elevation)` adjusts the current view in degrees. Reset with `setAngle(0)`. `setControls(false)` hides the controls.

To draw into an existing canvas, call `Posable.renderFrameToCanvas(canvas, solved, { time: seconds })`. The bitmap scales with the display density up to 2×. Give the canvas a CSS width such as `width: 100%` to make it responsive. With no CSS the first draw keeps the canvas at its original display size. For an export, use a detached canvas with `width`, `height` and `dpr: 1` in the render options.

## Find a starting point for a new move

Search the same library from a terminal. You can use words from an instruction even if you don't know the name of the exercise.

```bash
node cli/find.mjs "hands behind one knee"
node cli/find.mjs dumbbell --category strength --json
node cli/find.mjs floor-lying/bird-dog --out .check/draft.json
```

Search returns the best ten matches or all matches with `--json`. To save an editable copy, pass an exact ID and a new filename. The copy keeps the original ID, movement cues and any Desk Break attribution. Give your adaptation its own ID and follow the [authoring guide](AUTHORING.md). An agent can search cues, measure a grip over a whole move and inspect checker results as JSON.

## Take just the moves you need

With Node 22 or later, give the packer library IDs, single-move JSON files, or both. It uses the checked-in player and needs no package install.

```bash
node cli/pack.mjs custom/bird-dog cat-cow --out .check/routine.js
node cli/pack.mjs toe-raise examples/finger-roll.json --look round --palette sandstone --title "Desk break" --out .check/desk.html
```

The HTML file opens on its own, with the player, movement cues and controls. A JS file contains the player and just the selected moves. Put it beside your own HTML page and use it in place of the two scripts in the catalog example.

```html
<script src="routine.js"></script>
<posable-player move="cat-cow"></posable-player>
<posable-player move="custom/bird-dog"></posable-player>
```

If you already supply the player, add `--data-only` to the JS command for a smaller file that sets `window.POSABLE_MOVES`. Each catalog script replaces that global, so include all your moves together. A local file with no ID uses its filename without the `.json` extension. Desk Break moves carry the upstream notice.

The packer checks the whole selection before writing. Errors stop the export. Add `--strict` to stop on warnings too. Use `--force` when you mean to replace an existing output.

## TypeScript and ES modules

The runtime is written in strict TypeScript. `npm ci` and `npm run build` produce the classic script, the demo catalog, the interactive examples and the ES modules with their declarations. Use Node 22 or later for development. Run `npm ci` once in a fresh Posable checkout before running a downstream vendor script that rebuilds this package. The browser only needs `dist/posable.js` and your chosen move data.

To type a classic-script project include `dist/posable.d.ts` in your TypeScript project, plus `dist/demo-moves.d.ts` if you load the demo catalog or a pack. Keep `dist/esm/` alongside the declarations. `MoveCatalog` describes `POSABLE_MOVES`. Read the optional credit with `POSABLE_MOVES.attribution?.notice`. A pack without Desk Break moves leaves it out.

```ts
import { mountPlayer, type Move } from 'posable';

const reach: Move = {
  id: 'reach',
  contacts: ['footL', 'footR'],
  poses: [{}, { arm: [-90, 0, 0], hold: 1 }],
};
const player = mountPlayer(document.body, { move: reach, look: 'round' });
```

`posable/looks` shares the same registry. `normalizeMove` accepts unknown JSON and returns a `NormalizedMove`. Check its `schemaErrors` before using it. `solveMove` returns a `SolvedMove` with typed pose times, frames and camera bounds. `npm run typecheck` also compiles browser and Node consumers, including a solver import without DOM types.

The [authoring helpers](AUTHORING.md#build-a-step-from-footprints) in `posable/author` build a stance from two footprints, [place a palm against a surface](AUTHORING.md#rest-a-palm-on-the-waist), aim a hand or foot, mirror a pose and measure the result. They work in Node and add no code to the classic player.

The stretching timer can keep all its current mappings. [Extra figures](examples/stretching.json) maps exercise IDs to optional `figure` values for new demonstrations, including [finger glides](moves/custom/tendon-glides.json). Add the values to the exercise data only if the page should start using them.

## Colours

A palette is plain data: pass its id (`aubergine`, `sandstone`, `ink`, `graphite`, `linen`, `forest`, `warm`, `sage`) or a palette object anywhere a palette goes (`mountPlayer` options, `player.setPalette()`, `renderFrameToCanvas`, `<posable-player palette="...">` by id). An object only needs the colours it changes; the rest come from its `base` palette (warm when there is none):

```js
// a one-off palette object
player.setPalette({ base: 'sandstone', accentNear: '#c2410c', accentNearLower: '#ea580c' });

// or register it once and use it by id everywhere, including the custom element's attribute
Posable.registerPalette({ id: 'clay', name: 'Clay & rust', base: 'sandstone', accentNear: '#b4532a' });
```

`Posable.PALETTE_KEYS` lists every colour a look reads. The ones that matter most:

| key | paints |
|---|---|
| `bgTop`, `bgBottom` | the background gradient (the stage behind the canvas uses `bgBottom`) |
| `outline`, `innerEdge` | the ink outline and the faint inner edges |
| `torso`, `pelvis`, `waist`, `head` | the body |
| `nearSide`, `nearLower`, `farSide`, `farLower` | limbs on the camera's side and the far side (upper and lower segments) |
| `accentNear`, `accentNearLower`, `accentFar`, `accentFarLower`, `jointFocused` | the limbs a move puts in focus |
| `joint`, `chair`, `grid`, `axis`, `shadow`, `mat`, `matBorder` | joints, the support (chair, stool, couch or wall) and the floor |

`mode: 'light' | 'dark'` is informational: pick a light palette for a light page.

## Faces

Both looks can show a face to make the direction of a head turn clear. Round starts with a smile and Blocky starts with a plain head. Pass `smiley`, `dot`, `none` or a drawing function to `mountPlayer`, `player.setFace()` or `renderFrameToCanvas`. You can also use `<posable-player face="dot">` or register a custom face by id.

```js
// onFace(x, y) projects a point on the front of the head (metres from its centre) to the canvas
Posable.registerFace('wink', (ctx, { onFace, headR, palette, outlinePx }) => {
  const eye = onFace(-0.045, 0.03);
  ctx.fillStyle = palette.outline;
  ctx.beginPath(); ctx.arc(eye.x, eye.y, headR * 0.08, 0, Math.PI * 2); ctx.fill();
});
player.setFace('wink');
```

The face is clipped to the head and fades as it turns away from the camera. `Posable.listFaces()` lists the registered ids.

## Driving the figure from your own clock

Mount with `autoplay: false`. On every timer tick pass the elapsed seconds since the interval began. Seeking, pausing and coming back to a tab use the same calculation.

```js
const player = Posable.mountPlayer(container, { move, autoplay: false, controls: false });
const solved = player.getSolved();

function showStretch(elapsed, seconds, side) {
  const pattern = { hold: [[0, 1, 2], [2, 3, 4]], side };
  player.setTime(solved.timeAt(pattern, elapsed, seconds));
}
```

Indices start at zero. Use the number of poses for the end of the move, including a loop's return. `solved.poseTimes` lists each pose's `time` and `holdEnd`. A pose's optional `via` list gives its intermediate waypoints and times without changing those indices. A single range works too.

| Pattern | What the timer shows |
|---|---|
| `{ hold: [0, 1, 2] }` | Ease into pose 1, hold it and arrive at pose 2 when the interval ends. Short intervals still leave 20% for the hold. |
| `{ rep: [0, 4], repSecs: 5 }` | Repeat the selected part every five seconds. Use `repsPerLoop: 2` for two alternating reps in one cycle. |
| `{ loop: true, start: [0, 2], reverse: [false, true], side: 1 }` | Play backwards from pose 2 for the second side. |
| `{ loop: false }` | Stop at the end of a one-shot. |

Set `ready: true` to preview a cycle before starting. Use `reducedMotion: true` for the target of a hold or the move's defining pose. These options work on every pattern. Use `player.getSolved()` again after changing the move and call `destroy()` before removing a programmatic mount.

## Watch a move before accepting it

Install the development tools with `npm ci`. Rendering uses headless Chromium (set `POSABLE_CHROME` to an executable if necessary). Only video output needs FFmpeg with libx264. The portfolio browser test uses Git to check a patch in a temporary directory. Neither is used by the static player.

```bash
npm run build
node cli/render.mjs bird-dog --look round --palette sandstone --out .check/bird.mp4
node cli/render.mjs moves/custom/bird-dog.json --look both --time 2.8 --out .check/reach.png
node cli/render.mjs moves/custom/bird-dog.json --before floor-lying/bird-dog --view auto --view side --out .check/pair.mp4
node cli/check-move.mjs bird-dog --pose 2 --look round
node cli/check-move.mjs bird-dog --time 2.71 --no-sheet --json
node cli/check-move.mjs toe-raise --track heelL --track toeL --no-sheet --strict
node cli/check-move.mjs funny-moonwalk --footwork --no-sheet
node cli/render.mjs --all
npm run audit:moves
npm run test:browser
```

The renderer plays one cycle from the built classic script. Videos and stills use Round unless you choose a look. PNGs default to the defining pose. `--look both` stacks blocky above round. Short ids prefer custom moves. Use `floor-lying/bird-dog` to select the imported variant, or pass a category file and `--id bird-dog`.

Repeat `--view` to see multiple angles in one recording. The example above shows the original and the draft from their own angles, then the same pair from the side. `--before` accepts a library ID, a single move file, or the path to another built checkout with a matching ID. The reference plays on the left at the same fraction of its cycle as the draft. A checkout uses its own player. An ID or a file uses the current player.

`node cli/render.mjs --all` plays every entry in both looks at 12 fps and reports static images. Add `--strict` to exit 1 if either look stays still. For one move use `node cli/render.mjs toe-raise --strict`. `--json` includes the number of distinct sampled thumbnails in each look. A deliberate hold can be static. Sample a faster motion at a higher `--fps` if the clock keeps hitting the same pose.

The separate 30 Hz audit counts checker errors, warnings and affected entries. Add `--details` or `--json` to `node cli/audit.mjs` for individual findings. An error exits 1. With `--strict`, a warning does too. Browser tests also need ffprobe. Copy [the device check](dist/device.html) by itself to a phone. It includes the player and one bird dog. Measure the frame intervals for both looks and check the clock when coming back to the tab.

The checker draws every pose twice. It picks a second view for depth, accounting for custom camera angles. It also draws the midpoint of each transition, including the return. Pass `--json` for the report and sample times, or `--no-sheet` to skip the build and browser. The checker exits 0 on a pass, 1 for a failed check and 2 for a usage or file error. Add `--strict` to fail on warnings.

Use `--track heelL` to see how far the heel travels, where it peaks and when. [Track a palm relative to the knee or the nearest part of the thigh](AUTHORING.md#measure-a-whole-move) to check a grip. Use `--track elbowL,handL,elbowR,handR` to find when the forearms come closest. Repeat `--track` to compare points in one run.

Add [`--footwork`](AUTHORING.md#check-what-stays-on-the-floor) to see how far each shoe travels while touching the ground, including when a move declares no contacts. `node cli/audit.mjs --footwork` lists the ten biggest slides. A deliberate glide can be exactly right, so these measurements don’t change the verdict.

Use `--pose 2` (zero-based) or `--time 2.71` (seconds) on the checker or on a PNG render. Use `--pose 0 --via 1` for the second waypoint between poses 0 and 1. The checker marks the selected time in both views and prints world positions and contacts. On the checker and audit, `--fps 60` sets the solver's bake rate. On the renderer it sets the output frame rate.

For a closer look at the motion the player actually draws, use `node cli/check-move.mjs upward-salute-gentle --substeps 4 --strict --no-sheet`. This checks three extra moments in each interval without changing how contacts were solved. `node cli/audit.mjs --strict --substeps 4` does the same for the library.

## CLI commands

```bash
# build and run the type, unit and full-library checks
npm test

# rebuild the player, declarations and demo catalog
npm run build

# check one move and draw a contact sheet from two angles
node cli/check-move.mjs moves/custom/bird-dog.json --look blocky --out .check/bird-dog.png

# rebuild locally after editing an imported move
npm run import:desk-break

# preview a new Desk Break checkout in a separate directory
node cli/import-desk-break.mjs /path/to/desk-break --out .check/import
```

Put [local edits](AUTHORING.md#editing-imported-moves) in `moves/desk-break-overrides.json`. The importer can rebuild all 435 moves offline from `moves/desk-break-source.json`. Supplying a checkout without `--out` updates both the saved source and the imported library. Run `npm test` afterwards to rebuild the demo catalog and check the result.

## Docs

- The [glossary](GLOSSARY.md) defines the terms used in moves and reports.
- The [authoring guide](AUTHORING.md) covers the workflow, starting angles and diagnostics.
- The [rendering decision](docs/adr/0001-projected-2d-engine-over-threejs.md) explains the choice of Canvas 2D for a 3D figure.
- [Third-party notices](THIRD_PARTY_NOTICES.md) cover Desk Break and Figtree. Posable's own licence remains undecided.
- [Release checklist](docs/before-public-release.md) records the remaining decisions and the physical phone check.
