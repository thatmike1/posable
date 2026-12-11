Fix the glute bridge demo and the hidden-canvas resize bug before putting the player on the stretching page.

Reviewed round three at `aa30a8869`. The bridge shows a different foot position from the stretching instructions. A hidden 2× canvas grows on each redraw, and a Desk Break balance move visibly snaps at the loop boundary while the checker passes it. The programmatic player is usable for a first integration once the displayed moves and the canvas lifecycle are covered. The review was worth doing before wiring it in.

## What I reproduced

### 1. The glute bridge teaches a heels-only position despite the feet-flat cue

`moves/custom/glute-bridge.json:9–23` declares planted feet and says to keep them flat. The setup also uses the `foot: [-12, 0, 0]` angle from the feet-flat recipe in `AUTHORING.md:79`. The solver pins the lowest point and preserves the foot's initial rotation (`src/solver.js:519–540`). The checker measures the lowest point for lift (`src/check.js:234–257`), so one end of the sole can float while the report stays green.

I ran `node cli/check-move.mjs moves/custom/glute-bridge.json --out /tmp/figure-player-sol.HwkfPv/glute-bridge.png`. It returned `PASS`, zero warnings and `maxLift=0.2cm` for both feet. In the rendered setup and lift, only the heels reach the mat. A Node probe with `getWorldContactPoints` measured the left heel corners at 0.20 and 0.64 cm, and the toe corners at 16.34 and 16.78 cm, in both poses. Changing only the setup foot angle to `[42, 0, 0]` in a temporary copy brought the toe corners down to 0.20 and 0.64 cm. The copy passed and showed flat soles in the contact sheet.

Correct the setup angle and the matching authoring recipe. For this move's regression test, measure both ends of each sole so a heel-only plant can't satisfy the feet-flat cue.

### 2. A hidden player keeps enlarging its canvas on a high-density screen

When an embed is hidden with `display:none`, both client dimensions are zero. `renderFrameToCanvas` falls back to the existing backing dimensions and multiplies them by DPR again (`src/player.js:121–130`). Both playback and the resize observer can call it while the stage is hidden (`src/player.js:286–321,397–402`).

I ran the classic bundle from a local HTML fixture in Chrome with `--force-device-scale-factor=2` and stepped its animation callbacks. A 240 CSS px player started at `480 × 360`. After hiding it, two draws grew it to `960 × 720` and `1920 × 1440`. I stopped there. This is a repeatable increase in both dimensions, with four times as many backing pixels per redraw.

Skip mounted-player draws at zero layout size and redraw when the resize observer sees positive dimensions. Keep backing-buffer dimensions out of the fallback for CSS size.

### 3. The right foot snaps 22 cm when Side step and balance loops

`node cli/check-move.mjs moves/desk-break/balance.json --id side-step-and-hold --no-sheet` prints `PASS`, `loopSeam=17.7°` and no warnings. At the 10.4 s wrap, I compared the actual playback samples at `duration - 1e-6` and `duration`. The right ankle moves **22.37 cm**, and the right knee moves **11.74 cm**. A headless Chrome render of the two samples shows the right foot jumping outward. Setting `contacts: []` in a temporary copy, which disables automatic planting, reduced the seam to less than 0.01 cm.

The solver carries stateful contact anchors over two passes (`src/solver.js:435–448,470–545`), but playback wraps straight to the first baked frame (`src/solver.js:657–673`). The checker only compares local rotations at the boundary, with an 18° threshold (`src/check.js:22,269–282`).

Make the automatic contact state periodic and regression-test both sides of this actual wrap. Until then, flag a seam by world-space joint displacement as well as local angles and keep this move out of a curated lineup.

### 4. The README's custom element says Pause while the move stands still

I loaded the classic bundle in Chrome, connected `<figure-player controls>`, assigned `.move` as shown in `README.md:17–25` and stepped the animation scheduler. The button read `Pause`, the timer stayed at `0.0s` and there were zero queued callbacks. Calling `.player.play()` scheduled playback and the timer advanced. Mounting without a move sets the intended autoplay flag but schedules nothing (`src/player.js:183–187,410–413`). The later `setMove()` only draws (`src/player.js:365–371,442–455`).

Schedule playback when the first move arrives and autoplay is still intended. Keep explicitly paused and reduced-motion players paused.

### 5. The documented auto camera starts floor moves in the standing camera

I mounted custom Bird dog using the README's `view: 'auto'` option and registered a look that recorded the camera. It received `auto` at mount and `floor` after `setView('auto')`. Mount stores the literal string (`src/player.js:179`), bypassing `defaultViewFor` and falling back to the `full` camera (`src/player.js:136–145`, `src/camera.js:21–35`). The setter already treats `auto` as an instruction to select the move's view (`src/player.js:383–386`).

Apply the setter's normalization at mount. Omitting `view` also selected the right camera in the shipped demo.

### 6. An agent can get a zero-stretch PASS for a visibly detached arm

I added `"elbowL.pos": [0, -0.25, 0]` to the second pose of my temporary goalpost move and reran the checker. It printed `PASS`, `stretch=0cm` and zero warnings. A direct distance check measured the left upper arm at 54 cm and the right at 29 cm. In the Blocky contact sheet the longer arm splits into disconnected pieces. The parser accepts any known bone's `.pos` (`src/move.js:34–58`), FK adds it to the parent offset (`src/figure.js:242–251`), and the checker skips that joint entirely (`src/check.js:67–75`).

Limit offsets to the root and the specific bounded shoulder and neck translations the imported library uses. Reject a translated elbow as a schema error.

### 7. A typo silently disables the planted-foot check

I ran the CLI with `--no-sheet` on a two-pose fixture with `poses: [{}, {lift: 0.35}]` and `contacts: ["footl"]`. It exited 0 with no contact metrics. The same fixture with `["footL"]` exited 1 and reported `contact-lift` of 29 cm. Normalization copies any array elements (`src/move.js:87–95,149–156`) and the checker only considers six exact names (`src/check.js:229–236`).

Validate supported contact names at move and pose level and report the field and value that failed.

### 8. The contact sheet can hide the transition an author needs to inspect

`AUTHORING.md:18–23` asks the author to inspect key poses and midpoints. The checker PNGs for `moves/custom/standing-side-stretch.json` and `moves/custom/bird-dog.json` label the primary row “key poses & midpoints”, but each contains six key poses and zero midpoints. The depth row stops before the second side. On my three-pose goalpost sheet, the primary row includes the two forward midpoints and omits the loop return. `cli/check-move.mjs:61–85` replaces crowded schedules with poses only, and the schedule builder never adds a last-to-first midpoint.

Wrap tiles onto more rows and include the return transition for loops. Include the key poses from both sides in the depth view.

### 9. Re-importing Desk Break brings back the old knee-hug poses

I ran `node cli/import-desk-break.mjs /tmp/figure-player-sol.HwkfPv/upstream-subset` from the copied tool, with its own separate output directory and the actual upstream `floor-lying.json`. It imported 46 moves and replaced the round-three shoulder angles for both knee hugs with the old `arm: [-35, 0, -5]`, dropping the single hug's per-side focus. The importer takes `ex.keys` and overwrites each generated category (`cli/import-desk-break.mjs:62–77,97–109`). The repo's round-three data shows the local edits at `moves/desk-break/floor-lying.json:183–244`.

Store the two local adaptations as explicit overrides that the importer applies before writing output. Keep the existing clasp tests against the regenerated files.

## Embedding on the stretching page

The shipped classic script loaded over `file://`. In Chrome I mounted with a move, paused, switched both look and palette, resized a paused canvas through the actual observer, played a one-shot to its end and replayed it. Resize at DPR 2 changed `480 × 360` to `360 × 270` for a 240-to-180 CSS px change. Eight programmatic mounts queued eight callbacks. Plain DOM removal of one mount left eight queued. Calling `destroy()` on all eight left zero, and it also disconnects the resize observer (`src/player.js:404–408`). The custom element cleaned up on removal. Reattaching the same element showed a blank canvas until supplied a move again because the assigned move is discarded on disconnect (`src/player.js:443–456`). Retaining the raw move across reconnect would preserve that property.

The stretching page replaces its active illustration by writing `s-detail.innerHTML` and has its own pause and timer (`main:life/stretching/index.html:589–624`). For that page I would mount one player with `autoplay: false`, give it the active move, call `play()` and `pause()` from the page's run controls, and call `destroy()` before removing or replacing the mount. Use stills for any list previews. A simulated five-second gap in RAF timestamps advanced the player by 0.1 s on the next callback (`src/player.js:303–317`). The stretching timer uses elapsed wall time, so it should drive the figure explicitly if reps or holds need to stay in phase on return to the tab. Real tab suspension and phone frame rates remain unverified.

The imported single knee hug clasps the front of the shin. The stretching page's `single-knee-hug` asks for hands behind the knee and the other foot down (`main:life/stretching/library/exercises.json:802–820`). Match the intended variant before mapping those IDs. `main:life/stretching/publish.sh:11–14` copies an explicit file set, so add the chosen player script and move payload to that set when integrating.

## Authoring and verification

I used the angle table in `AUTHORING.md` to write a three-pose Standing goalpost raise in `/tmp`. Its stance was `leg: [0, 0, 9]` with both feet declared planted. The sequence went from rest to `arm: [0, 0, 88]` with straight elbows, then `arm: [0, 90, 88]` with `elbow: [-90, 0, 0]`. I used a 1 s beat and a 0.6 s hold at the top. `node cli/check-move.mjs /tmp/figure-player-sol.HwkfPv/wall-goalpost.json --out /tmp/figure-player-sol.HwkfPv/wall-goalpost.png` exited 0 with zero warnings, zero contact drift or lift and a readable 3.6 s move in both views. The guide and CLI were enough to author it. The sheet still needs a visual pass, as the stretched-arm and bridge probes show.

All 15 tests passed with `NPM_REAL=1 npm test`. The 435 imported moves solved with the suite's zero NaN and bone-stretch checks, and 409 passed its anatomical checks. An independent scan at the runtime's 30 Hz also gave 409 passes for the imports and three passes for the custom moves. I rebuilt both bundles in a temp copy and compared them byte for byte with the tracked files. I rendered the demo, looks and palettes pages in headless Chrome, plus sheets for the three custom moves and single knee to chest. I did not visually inspect all 435 imports. Scratch fixtures and PNGs are under `/tmp/figure-player-sol.HwkfPv` on the desktop.

## Desk Break attribution

The full license in `THIRD_PARTY_NOTICES.md:7–28` matched the upstream MIT license in a text comparison. The upstream README identifies the exercise JSON as the source for its MIT-licensed animation library. [Desk Break README](https://github.com/shlomorsh/desk-break/tree/8d475aa476b2c0e9ec6d09d8558faf17161e19ef#the-animation-library), [upstream license](https://github.com/shlomorsh/desk-break/blob/8d475aa476b2c0e9ec6d09d8558faf17161e19ef/LICENSE).

A standalone copy of `dist/demo-moves.js` contains all 435 imports and the copyright and MIT label, but the permission notice is absent. I confirmed this by reading the generated payload and comparing it with the license. The generator emits only the attribution summary (`cli/build-bundle.mjs:127–134`). If distributing that data, include `THIRD_PARTY_NOTICES.md` in the shipped files or put the full notice in the standalone data script. Use the same rule for an extract containing a substantial portion of the catalog.

## What Mike decides

The palette and look are still Mike's choice. For the stretching page, I would fix the bridge and hidden canvas first, then dogfood a small set of matched moves using the programmatic player. Only the single-knee-hug variant needs a content choice if the intent is to change the page's existing instructions. The cosmetic choice can happen independently of the fixes. A public release would also need the loop and authoring checks addressed and the Desk Break notice included with any redistributed catalog.
