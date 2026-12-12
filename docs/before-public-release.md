# Before a public release

What the first real use (the stretching page, 11 Dec 2026) left open. Nothing here blocks the page.

## From Sol's review (`REVIEW-sol.md`)

- **#6 covered.** Only root, shoulder and neck offsets are accepted. Shoulder and neck travel is bounded and the checker measures the translated joints.
- **#7 covered.** Contact names are checked in both places. The diagnostic identifies the field, index and value.
- **#8 covered.** Sheets wrap, show every transition including the loop return and show every pose from a second angle.
- **#9 covered.** The importer applies the local overrides before validation. A regression test covers both knee hugs.

## Licence

- Mike still needs to choose a project licence. There is no `LICENSE` file. The player header now makes no licence claim.
- The generated demo data script includes the full Desk Break notice from `THIRD_PARTY_NOTICES.md`. Keep that notice in downstream catalogs.

## Found while dogfooding

- **Clock-driven playback covered.** `solved.timeAt(pattern, elapsed, length)` handles holds, reps, loops, sides, previews and reduced motion. The existing timer can stay as it is.
- **Seated lifts and supports covered.** The pelvis can rise and travel forward. Palms can now stay planted on a seat, a chair back or a wall. Both looks draw the same supporting surface the checker measures. The existing chair, a backless stool and a couch edge are available.
- **Hand detail covered.** Five named hand shapes and custom bend angles work on either wrist. Both looks support a close-up of one or both hands. The four fingers curl together. The thumb moves with them. Individual finger choreography is outside this model.
- **The default look is still `blocky`** while the first real page chose `round` (cleaner silhouette at phone size, and with its smiley face it shows where the head faces). Decide the default.
- **DOM tests covered.** `npm run test:browser` loads the classic script from disk and exercises the player in Chromium, including late data, early properties, reconnects, auto view, paused resize, replay and reduced motion.
- **A physical phone still needs a check.** [The device check](../test/device.html) runs a five-second frame interval sample on the current device. Run both looks, then switch tabs while playing and come back. The clock should have advanced by zero while hidden. The log records a headless Chromium freeze and resume. Phone performance cannot be inferred from that test.
- **The whole catalog needs a clean run.** The original 72 `contact-hover` warnings affected 40 moves. The 15 `self-collision` warnings affected seven. A single move can have several problems. Run `node cli/audit.mjs --details` to see the current list at 30 Hz. Watch each repaired move through a full cycle in both looks, including any handover of weight from one side to the other.
- **Shoulder reach covered.** A bounded shoulder translation allows a reach across the chest. The single-knee grips now meet the same 11 cm palm-to-leg-axis tolerance with both hands. The two grips target different places, behind the knee for the stretching page and the upper shin for Desk Break.

## What remains a decision

The repository stays private. Mike decides whether to merge the branch, which look should be the default, which licence to use and whether to release anything publicly. The six [extra timer mappings](../examples/stretching.json) are optional. The stretching page still works with its existing mappings.
