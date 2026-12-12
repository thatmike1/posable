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
