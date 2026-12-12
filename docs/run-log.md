# Posable run log

## 12 December 2026 · Starting point

Both local and remote main were `e4175d9071c48d02c962d0323f438b1fb8200966`. GitHub reported a private repository. I saved that tree in scratch for measurements and comparison. Work stays on `astra/best-tool`. The library's own licence, default look, merge and any public release are Mike's calls.

I read the project guides, Sol's review, the projection decision, the release list and the history on ccChat-general-bnke. The laptop's stretching checkout predates the integration. I checked the most recent commit touching that folder on GitHub (`5b26836e4`), extracted the integrated page into scratch from the local remote-tracking ref and compared its stamped player with main. The bytes after the stamp match. Its timer uses 20 distinct moves. Two names, bird-dog and glute-bridge, each also belong to a different imported move. Count every entry and prefer the custom version for the page, as its vendor script does. The importer already reads overrides despite item 9 on the release list. It needs a round-trip test.

I put scratch under `~/.cache/posable-run`, including temporary browser profiles. The baseline tests and a 30 Hz scan wait for the other job to leave Godot idle. Next comes an offline headless renderer, then the port, then improvements checked against the baseline. The before/after page will keep the baseline fixed.

### Risks to check before building on a change

- A checker can pass a move that looks wrong. Review real playback in both looks, including transitions, in addition to the checker.
- A port can change rotation order, loop timing, public names or the vendor build. Compare the full baked trajectories, check the script from disk and run a scratch copy of the consumer without editing its code.
- Shared move files should never become executable HTML. Send them into a sandboxed browser as data. Avoid the old sheet command until its hard-coded temporary directory and script interpolation are gone.
- New body support, hand motion and camera work can change old poses or hide a limb. Keep new articulation opt-in, test support points in world space and compare all page moves side by side. Keep the 15-bone convention.
- Rewriting generated data can undo local fixes. Check the original overrides first, regenerate only from a known input, inspect changes and preserve real warnings. Keep data changes separate from the port so each can be reviewed.

## 12 December · Baseline and playback harness

The original `npm test` passed 25/25. Its 15 Hz import test checked all 435 moves. My 30 Hz scan and the new `npm run audit:moves` agree on all 445 entries (53,711 baked frames). 419 pass, 365 have no diagnostics. There are **73 errors on 26 moves** and **121 warnings on 62 moves**. The errors were 72 joint limits and one floor penetration. The warnings were 32 joint limits, 72 hovering contacts on 40 moves, 15 collisions on seven moves, and two jumps. The release list had counted individual warnings as moves. The 20 stretching moves are clean. The actual player is 113,252 bytes, 31,231 with Node gzip. Importing the original ESM entry failed because the solver didn't export BAKE_FPS. The baseline uses direct module imports as the existing tests do.

Added `cli/render.mjs` for MP4s, PNGs, a previous checkout alongside the current one and a full-library playback check. The browser runs offline with its sandbox on. Verified its profile path is inside the scratch folder. `node cli/render.mjs --all --json` played all 445 entries at 12 fps, 21,302 samples per look. I watched both sides of bird dog in a 235-frame video. The reach order is clear. The weight-bearing palm is hard to distinguish from the forearm, and the head obscures the far arm.

Two entries were static in at least one look. Direct measurements confirm the solver holds the toes on the floor throughout toe raise and the heels within 0.24 cm of the floor throughout seated heel raises. Seated toe raises and heel-toe rocking have the same problem. Address rolling foot contacts separately, after the port. The added Node test passed (26/26) and both browser tests passed, including an 8-frame silent cycle. Next is strict TypeScript with trajectory parity before any motion changes.
