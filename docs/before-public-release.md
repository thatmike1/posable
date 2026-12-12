# Before a public release

What the first real use (the stretching page, 11 Dec 2026) left open. Nothing here blocks the page.

## From Sol's review (`REVIEW-sol.md`)

- **#6 covered.** Only root, shoulder and neck offsets are accepted. Shoulder and neck travel is bounded and the checker measures the translated joints.
- **#7 covered.** Contact names are checked in both places. The diagnostic identifies the field, index and value.
- **#8 covered.** Sheets wrap, show every transition including the loop return and show every pose from a second angle.
- **#9 covered.** The importer applies the local overrides before validation. A regression test covers both knee hugs.

## Licence

- Mike still needs to choose a project licence. There is no `LICENSE` file. The player includes a third-party notice specifically for the Desk Break joint layout and pose conventions. It makes no claim about the project licence.
- The generated demo data script and exports with Desk Break moves include the full Desk Break notice from [the third-party notices](../THIRD_PARTY_NOTICES.md). Keep that notice in downstream catalogs. The offline pages also include the [Figtree licence](../pages/assets/figtree-OFL.txt).

## Found while dogfooding

- **Clock-driven playback covered.** `solved.timeAt(pattern, elapsed, length)` handles holds, reps, loops, sides, previews and reduced motion. The existing timer can stay as it is.
- **Seated lifts and supports covered.** The pelvis can rise and travel forward. Palms can now stay planted on a seat, a chair back or a wall. Both looks draw the same supporting surface the checker measures. The existing chair, a backless stool and a couch edge are available.
- **Hand detail covered.** Five named hand shapes and custom bend angles work on either wrist. Both looks support a close-up of one or both hands. Fingers can curl together or one at a time. The thumb has a single path across the palm.
- **The default look is still `blocky`** while the first real page chose `round` (cleaner silhouette at phone size, and with its smiley face it shows where the head faces). Decide the default.
- **DOM tests covered.** `npm run test:browser` loads the classic script from disk and exercises the player in Chromium, including late data, early properties, reconnects, auto view, paused resize, replay and reduced motion.
- **A physical phone still needs a check.** Copy the [standalone device check](../dist/device.html) to the phone and open the file in its browser. It measures five seconds of frame intervals for one figure and keeps the two results on screen. Run both looks, then switch tabs while playing and come back. The clock should have advanced by zero while hidden. The log records a headless Chromium freeze and resume. Phone performance cannot be inferred from that test.
- **Whole catalog covered.** All 456 moves passed at 15, 30, 60 and 120 Hz without warnings. Run `node cli/audit.mjs --strict --details` to check at 30 Hz. Add `--fps 60` to change the bake rate or `--substeps 4` to inspect three extra instants between every pair of stored frames. `node cli/render.mjs --all --strict` reports a failure if either look stays still for a whole move. Watch a full cycle too, especially when weight changes sides.
- **Shoulder reach covered.** A bounded shoulder translation allows a reach across the chest. The single-knee grips now meet the same 11 cm palm-to-leg-axis tolerance with both hands. The two grips target different places, behind the knee for the stretching page and the upper shin for Desk Break.

## What remains a decision

The repository stays private. Mike decides whether to merge the branch, which look should be the default, which licence to use and whether to release anything publicly. The six [extra timer mappings](../examples/stretching.json) are optional. The stretching page still works with its existing mappings.
