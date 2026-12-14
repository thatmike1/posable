# Posable run log

## Result

[Try six exercises on the landing page](../pages/index.html) or [lead the dancers in the portfolio preview](../pages/portfolio.html). Both run from disk. The [live portfolio toy](https://thatmike1.dev/#posable) now links to the [public demo](https://posable.thatmike1.dev/). The Posable repository stays private.

[Watch all 20 timer moves and two foot exercises against the original player](../pages/before-after.html). Choose **Play all** to run through them. The original side follows the new holds and transitions so the two figures reach each pose together. The six exercises below the comparison would complete the timer’s coverage.

Round is now the default. Select Blocky to keep the angular figure. All 456 moves play in both looks. The checker went from 73 errors and 121 warnings on 445 entries to zero of either on 456. The classic script still works with the timer’s original data. Posable now ships the TypeScript declarations, [a headless video tool](../cli/render.mjs), and [a searchable library](../pages/demo.html) that can save an exercise as a playable file.

The [final checks](#final-checks) cover a fresh build, the full library and the unmodified timer. The [release list](before-public-release.md) records the remaining physical phone check and Mike’s decisions. The demo and toy shipped on 14 December 2026.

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

## 12 December · Strict TypeScript port

Ported every runtime module. The build emits typed ES modules and one minified classic script from the same entry point, with declarations for the custom element and the two script globals. The module entry now exports BAKE_FPS. The data boundary checks contact names and reports the failing field (#7). I dealt with the header and catalog notice here because both are generated by the build. The header makes no licence claim. Desk Break's full notice travels in the catalog. No project licence was chosen. The development tools are pinned in the lockfile. Runtime dependencies remain zero.

I matched the port to the archived main on all 445 entries. A per-entry SHA-256 over every baked frame's time, quaternions, world positions, world rotations, focus and declared contacts matched across all 53,711 frames. The full diagnostic reports matched too. In headless Chromium all 2,670 pixel comparisons matched (start, defining pose and 68% through each move, both looks), no classic API keys disappeared, and all 21,302 playback sample counts per look matched. The port alone weighs **64,620 bytes raw / 24,940 gzip**. `npm run typecheck`, `npm test` (29/29) and `npm run test:browser` (2/2) passed.

Next I will review this exact port before changing motion. Then come move validation, reliable multi-angle sheets, importer coverage and testing with the real timer. Any independent review uses the same quiet-machine gate and a scratch-only copy for builds.

## 12 December · Complete sheets and reproducible imports

The old six-pose bird dog and side stretch schedules showed six poses, no midpoints and only four poses at the second angle. I watched the new bird dog sheet with six poses, six transitions including the return and all six depth checks. The checker uses the offline browser harness and passes names and moves as data. The importer can write to a separate directory and checks every category before it starts replacing files. I ran it on the 11 original categories from Desk Break commit `8d475aa476b2c0e9ec6d09d8558faf17161e19ef`. All 435 moves and the catalog matched the checked-in files byte for byte. `npm test` passed 33/33. `npm run test:browser` passed 3/3 including the sheet with HTML-like labels.

I also ran the stretching page's own vendor command on the clean port, then opened the resulting page from disk in offline Chromium. All 76 mapped segments worked at 360 px with round, 1280 px with blocky and 360 px with reduced motion, seven elapsed times per segment. No code change to the page. I watched the original 20 moves in five groups. The main things to watch again are the abrupt hand overlap on the neck stretch, the seated twist, small arm circles that read as flapping, high toes during the pelvic tilt and the unsupported legs and hands on the couch.

Neon's review of the port reported type and embedding edge cases. I reproduced the type errors for two shipped moves, 435 upstream inputs, switching looks and Node without DOM types. Next I will address them and check the remaining findings. A bundle wrapper change risks losing the global in older browsers or changing neighbouring scripts. Check the VM, browser, catalog and vendor again. Then close the translated-joint gap and add timer playback.

## 12 December · Independent TypeScript review

I reproduced the review's failures in this checkout and in scratch. The solver import now type-checks without DOM types, while browser code gets the actual platform interfaces. The declared move types accept the mouse prop coordinates and upstream amount field. The built-in looks can be interchanged. Element properties are readable and hold their values across connection and removal. I restored the malformed-look fallback, ES2020 support, the global in a script wrapper and isolation from adjacent scripts. The compiler resolves from the project, including a parent node_modules. A fresh checkout needs `npm ci` before rebuilding, including for the stretching page's vendor command. The checked-in standalone script needs no install.

The Node-only, browser, look-switch, 445 local and 435 upstream type probes all passed after the fixes. A build with the dependencies in a parent directory matched the checked-in dist. `npm run typecheck` passed. `npm test` passed 34/34, `npm run test:browser` passed 4/4. The 445 hashes and reports still match main. Next, reject misplaced offsets, measure contact durations at the actual bake rate and test timer mappings. Changing validation can catch old data too, so check the full set before accepting it.

## 12 December · Validation and timing faults

The original CLI returned PASS for a 25 cm elbow offset and a foot contact named `footl`. Both now exit 1 with a schema error naming the offending field. The arm and neck translation limits are 7 and 4.5 cm from rest. The largest values found in the library were 6.5 and 4 cm. The checker measures the translated segments too. Bad pose, view and clock inputs get diagnostics. The frame budget protects against accidental unbounded allocation and can be raised explicitly.

I measured 9.76° of drift halfway through a one-second hold in a three-pose smooth arm raise. The spline now stops for the hold. Exact contact changes take effect at the pose itself. The jump and hovering tests use the baked interval. `npm test` passed 41/41. The 30 Hz audit still found 73 errors and 121 warnings, with no change in count for any move. The updated wrapper also passed the real vendor and 76-segment replay checks after the log was committed. Next is the clock helper, preserving the consumer's timer boundaries even on the short second side.

## 12 December · A clock a page can drive

Added `solved.timeAt(pattern, elapsed, length)` for timed holds, repetitions, normal or reversed loops and one-shots. It supports the page's side ranges, lead-ins, two reps per cycle and reduced-motion stills. A page may keep its own clock with no migration. I copied the new script into the scratch consumer and compared the helper with its actual `figureTime` in Chromium. **1,596 comparisons, zero mismatches** (76 mapped segments × seven samples × three configurations). `npm test` passed 47/47, including short intervals, repeated sides, seek boundaries and invalid inputs.

Next comes the player. Changing scheduling risks blank or duplicate players after a reconnect, a hidden tab or a late move. Exercise real controls and resize events in the browser, a page freeze and resume, and reduced motion. A simulated phone viewport cannot settle the physical phone performance question.

## 12 December · Browser playback

I reproduced three visible failures. A move assigned before the script ran disappeared. Prev shifted 12 px on pause and destroying a prior mount erased its replacement. All three are fixed. Players can reuse a solved move, update controls and styles without a restart, report time and play state, reverse a one-shot, and change the camera angle. They suspend their animation callbacks when hidden or offscreen. A failing custom look releases the canvas state. Keyboard and scrubber labels describe the current action and pose.

`npm test` passed 48/48 and `npm run test:browser` passed 9/9. The updated script passed the 1,596 timer samples in the offline consumer. I checked the controls at 360 CSS px with DPR 2 and a paused resize from 240 to 180 CSS px. In a separate headless Chromium process using a debugging pipe without Playwright's focus emulation, I activated a second tab, froze and resumed the first page, then reactivated it. The player was at 0.083 s for hidden, freeze, resume and visible events and 0.333 s after playback resumed. I added `test/device.html` to measure on a phone later. Both five-second headless laptop samples at 656 × 492 backing pixels measured 60.0 fps before the figure work. No physical phone was used.

Next are foot pivots, seat supports and optional finger articulation. Risk here is making a contact look fixed while the actual supporting part slides. Measure the heel, toe or palm instead of the wrist or ankle where relevant. Keep all existing contacts and defaults. Capture any imported adaptations in reproducible data and compare the old and new movements before keeping them.

## 12 December · Heels and toes

Added `footPivotL` and `footPivotR`. A fixed footprint lets the ankle move around the lower edge of the shoe. The checker follows that footprint, and warns if visibly different poses collapse into less than 5 mm of motion everywhere. Both looks now honour focus on just the foot or hand. I adapted 13 moves, including seated fast feet, where the old maximum surface travel was 0.23 mm. The importer can apply small pose edits without copying an entire move into the overrides.

I watched paired playback of all 13, including the fast alternating lift. The original toe raise had zero toe travel. The new one reaches 10.0 cm over stationary heels. The old calf raise lifted heels and toes together by 1.5 cm. The new heels lift 11.47 cm while the toe corners stay on the ground. A new corner test caught a tilted toe in squat to calf raise, now corrected. `npm test` passed 52/52. `node cli/render.mjs --all --json` sampled all 445 moves in both looks and returned **no static moves**. The audit now finds 69 errors on 25 moves, 121 warnings on 62. The paired movies showed the standing figure still reaches for an absent chair. Address that with the props next.

The seated solver already adds lift to pelvis height. The missing part was support at seat height plus a matching prop. Risk is pinning a hand outside the drawn seat or solving an unreachable pose. Check the palm against the actual extent and height, keep unsupported attempts visible to the checker, then verify bracing during a lift.

## 12 December · Hands on real supports

The solver, checker and two looks share one seat or rail. The original chair is still the default for seated moves. A backless stool and a wider couch support a lift. A standing figure can hold the back of a chair with one or both hands. The checker verifies palm height, drift and whether the contact falls inside that surface. I adapted 13 standing moves to the rail. In an early leg swing the free toe hit the floor and lifted the supporting foot and hands by almost 3 cm. Bending the swinging knee solved it. I watched paired clips of the 13 and turned the standing fire hydrant so the rail leaves the rising knee visible.

The test checks every braced palm on every frame within 1 mm and the height of every declared supporting foot to the same tolerance. It also checks unreachable supports. `npm test` passed 55/55 and `npm run test:browser` passed 9/9. The 30 Hz audit still finds 69 errors and 121 warnings.

Next I will build the four missing couch moves from the page's instructions and improve both it already plays. Changing transitions risks breaking its timed sides or passing one shin through the other. Keep the existing pose numbers, measure the weight-bearing points and compare the videos.

In the couch prototype, the 9.5 cm hip lift works, but interpolating directly from one crossed leg to the other puts the shins through one another. The folded-leg switch also passed 5.3 cm below the floor. Adding new numbered poses would break timer ranges such as [0,3] and [4,7]. I will add optional intermediate poses on the path to the next numbered pose. The risk is shifting timing or omitting those poses from inspection, so test exact times, schema, checker and sheet coverage before using the feature.

## 12 December · A path between timed poses

A pose can now give a transition length and a list of waypoints to the next numbered pose. The player and timer keep the same pose numbers. The checker sees the extra contacts and the sheet shows every waypoint twice, plus the midpoints on either side. `npm test` passed 58/58 including the loop return, a one-pose loop, a hold, both hands reaching in turn, invalid fields and precise timer ranges. Browser tests passed 9/9. I compared the complete audit JSON before and after this change with `cmp`. All 445 reports were identical. Next, put the couch transitions through those checks and watch them.

## 12 December · Six moves on the couch edge

I used the existing page's instructions to add a supported hip lift, frog, alternating knee drives and a folded knee drop. I also reworked its figure four and hip rotations. The existing timer ranges are unchanged. The four optional figure mappings are in `examples/stretching.json`. The real stretching checkout stays unchanged.

I watched a four-move reel and the two old and new moves side by side. The hip lift carries the pelvis 11.5 cm forward and 9.5 cm up. The frog rises 7.3 cm. In the knee drop the knee moves from 50.2 to 28.5 cm high while the outer shoe stays at 45 cm on the cushion. Tests follow the knees, ankles, feet and palms. They check the two figure-four ranges return to the same pose and the feet take turns on the floor. The far shoe can merge visually with the thigh in round. I will check it again after changing the outlines and depth order. `npm test` passed 62/62. Browser tests passed 9/9. The 449-move audit has 69 errors and 121 warnings, none on these six.

Next are finger glides and a shake-out, the two remaining gaps on the page. A close-up risks clipping tips, hiding the wrist or showing a different hand than the timer asks for. Keep hand detail optional on the same wrists and test joint lengths, hand shapes, framing and the mappings in a separate scratch copy.

## 12 December · A hand exercise at phone size

The first five glides follow the page's left-hand sequence. Poses 6 to 11 repeat it on the right. Each five-position repetition maps to the page's 20 s clock. A pose can request open, hook, tabletop, straight fist, full fist or three custom bends. The four fingers bend together, with thumb opposition, on the same 15-bone figure. The view fits the entire gesture once. The existing views can still show the full body. I added the mapping to the example data.

I watched both looks in motion, compared four hand angles and changed the arm angle so that the wrist stays straight. The first prototype let the thumb go about 18 mm into the index finger. The new path passes the clearance test at each frame. The tests also check segment lengths, the five shapes in order, timing, corners of the view, floor penetration, and an abrupt finger jump. In offline Chromium, each active hand produces five distinct images at 240 × 180 while the resting half is pixel-identical. `npm test` passed 67/67, browser tests 10/10. The audit has 69 errors and 121 warnings over 450 moves. The clean couch commit also passed the real vendor and 1,596 timer sample checks.

Next, complete the shake-out. Rehearse all six optional mappings in their own scratch copy so a modified data file cannot mask a problem in the unmodified consumer. Then work through the imported catalog's actual pose faults. Do not remove diagnostics or widen joint limits to improve a count.

## 12 December · The last missing demonstration

The shake-out settles every three seconds, including at the page's 15-second finish. I watched it with the original hands, detailed fingers and then simple palms from a different angle. At full-body size the palm silhouette makes this particular motion easiest to see. Both heels and toes stay down. Tests check that hand travel exceeds elbow travel, that the feet remain still, and that all six optional timer ranges return to the same body position. `npm test` passed 69/69. Browser tests passed 10/10. The audit now covers 451 entries, with the same 69 errors on 25 and 121 warnings on 62.

Next are the clean vendor runs including a scratch copy with just the six optional figure mappings. Then start with arms and knees hovering above the mat. Re-importing a category risks losing unrelated data or another change to the same move. Compare every untouched entry and keep the original source instructions, IDs and position in the catalog.

## 12 December · Heels slide and toes tap

The real vendor script on the clean shake-out commit copied 20 moves, including 10 from Desk Break. In the unchanged scratch page all 1,596 timer samples passed again. A separate copy with only the six optional figure mappings played all 29 exercises in 90 timed segments. I checked seven samples per segment in each of three configurations, 1,890 matches in total.

I watched ten lying movements before and after. The early heel slide cleared the checker while its heel still floated 5.5 cm up. In the revised one the heel stays within 4 mm of the mat through the slide. The toe tap now lands on the toes. The bicycle's ankles pass at different heights. The straight leg rises to bent-knee height. I kept the original instructions and timings and compared every imported record. Exactly the ten updated overrides changed. The audit found 69 errors and 103 warnings.

A more precise test for the breathing pose found that a declared palm slides 4.77 mm as the shoulder moves. The solver currently forgets an explicit hand or foot anchor whenever an elbow or shin is on the floor, then plants it again at each new frame. I will try keeping explicit contacts fixed. Risk is a joint flip when the anchor is out of reach, or an unexpected change in a move that relied on this drift. Compare every affected move and keep the fix only if it preserves intent. The pelvic tilt test also measured 1.8 cm of actual rise. Increase it a little while keeping the head down.

Keeping explicit contacts won. Across the 451 moves, 445 frame hashes stayed identical. Three of the six differences rounded to zero millimetres. The other three affected elbows on the bridge, pelvic tilt and breathing pose. I watched them side by side and tuned the latter two again. The ten moves keep the hands within 1 mm of their starting positions and the head on the floor within 1 cm. The tilt lifts the pelvis 2.6 cm and leaves both entire soles flat. `npm test` passed 72/72. The audit still finds 69 errors and 103 warnings.

The knee roll clip showed another problem. Both knees move, but the shoulders come up by 8.5 cm. Next, keep the shoulders down through the rolls and twists, and check the same points through a bridge. A deeper drop risks turning a flat foot through the ankle. Check actual shoe corners and shoulder height at every frame.

## 12 December · Shoulders down and knees together

The page's knee rolls now keep both knees about 13 cm apart, and the shoulders move at most 3 mm. The new overhead camera made it possible to see which way the head turns in a lying twist. I tried 25 angle combinations and kept the lower angle on the page's knee rolls to show the bend. Sheets pair the overhead and floor views. The two bridges form a line from shoulders through hips to knees. Both heels and toes stay within 2 mm of the mat in the six roll, twist and bridge exercises. I added the small return arch from the page's pelvic tilt instructions within the original three seconds.

I watched paired clips in both looks. `npm test` passed 74/74 and the browser suite passed 10/10. The audit found 69 errors on 25 moves and 94 warnings on 50. Only the five intended imported entries changed in this step.

Next, use the shoulder translation for knee grips. The risk is solving one pose while the hand swings through the chest on the way there, or pulling on the shin instead of behind the knee. Test the distance to the intended segment on both sides, watch the transition, and preserve the clock's pose numbers.

## 12 December · Both hands reach the knee

I measured the centre of each palm against the axis of the intended part of the leg. In the page's behind-knee hug, the far palm was 29.4 cm away. Both palms now land about 10.3 cm away on opposite sides of the raised thigh. In Desk Break's single-knee hug, the far palm moved from 15.5 cm to 10.1 cm from the upper shin. I removed the old 17 cm exception from the test. The arm paths use the existing bounded shoulder offsets. I watched both directions of the single hugs and the rocking double hug alongside the originals. The head stays down and both feet start flat. Only the two intended imported records changed. `npm test` passed 75/75 and the full audit is unchanged at 69 errors, 94 warnings.

The reclined figure four currently reaches into empty space too. Next, place the ankle across the other thigh, keep it attached on the way up, then bring the hands in. Two risks are drawing the leg through the supporting knee and losing the upper hand behind the crossed leg. Check their paths from more than one view.

A prototype also produced a 45 cm wrist jump in one frame with no angle warning. In the catalog the maximum single-frame hand travel was 48.1 cm on the skater step. After the lying grips I will address abrupt collision corrections in the solver and checker. That could change moves across categories, cause new intersections, or introduce drift during holds. Measure per-frame position and acceleration before and after, compare unchanged poses, and check whole loops.

## 12 December · The crossed ankle stays in place

I watched reclined pigeon, figure four and butterfly beside the originals and checked the blocky contact sheet. The first two now cross from opposite sides, lift together and get both palms behind the supporting thigh. The gap from the ankle centre to the leg axis stays between 11.09 and 11.15 cm throughout each lift. The butterfly opens to 81 cm between the knees with both heels down and soles meeting. A move can specify a starting camera angle to show the ankle from either side. Selecting a view in the player still takes precedence.

Exactly those three imported moves changed. The Node suite passed 78/78, the browser suite 10/10. The full audit has 69 errors on 25 moves, 86 warnings on 47. Next I will test smoother collision correction. I saved the current frames' hashes and measurements before that change. I will check both the hands' paths and the distance inside the body, so smoothing cannot hide a hand moving through the chest.

## 12 December · A hand can go around the body without popping

I ran both scratch consumer checks on the clean camera commit. All 1,596 unmodified timer samples and 1,890 with the extra mappings still matched. I then tried eight ways to resolve collisions. Smoothing after the fact let a hand pass through a leg. Always pushing from the preceding sample sometimes gave the same twist completely different end positions at 15 and 60 Hz. The new pass plans the whole free arm path after the planted limbs have settled. It turns the shoulder and bends the elbow, tapering the change across nearby frames and to zero at planted hands. It solves a hold just once. The result also reports the largest wrist adjustment for an author to inspect.

I compared frame hashes over 451 moves. 326 stayed identical and 125 used the clearance pass. Among those 125, the count with a hand or elbow travelling over 15 cm in one frame fell from 30 to 3. Peak wrist travel fell from 48.1 to 11.3 cm on the skater and from 21.3 to 8.3 cm on the page's twist. The tests keep the original two inputs and check the whole path, between frames, across the loop, during the hold and at three bake rates. I watched eight paired moves. The hands swing continuously. In the seated twist the hand still ends high, and in the side stretch it clears the head too far. Both need new poses.

`npm test` passed 80/80. The browser suite passed 10/10. The audit reports 69 errors and 92 warnings. Four previously unflagged floor stretches now have ten arm collisions between them. The butterfly twist lost four. Next, fix those poses and the page's twist. The hips of one folded-leg stretch start 45 cm off the mat. Putting them down can force a bent shin or a palm through the floor. Check heels, knees, pelvis, hands, and transitions at more than one sample rate. After that, teach the checker to detect abrupt changes in position and the need for large arm corrections. Distinguish an intentional fast arc from a single-frame snap.

I am grouping the page's two other seated stretches with the twist. They share the same chair, resting hands and foot placement. The extension could drive the upper back or hands through the backrest. The nod could disappear in front view. Check against the chair geometry, measure head and hand separation, and retain the page's timing indices. The other seated and floor poses will follow separately.

## 12 December · Three chair stretches have clear resting points

I watched the nod, extension and twist alongside the baseline in both looks. The nod drops the head by 5.4 cm and brings it forward by 12.8 cm without lifting the shoulders. The extension holds the palms within 1 mm of their intended distance from the head as the upper back meets the chair. During each twist one palm reaches the opposite knee, the other rests on the top rail. Both soles stay flat within 1 mm. At 15 Hz the first turn ends halfway between two samples. The palm is within 2 mm at that instant and 1 mm during the hold. The comparison also shows that the blocky head needs a clearer direction cue.

Only these three of the 435 imports changed. Node passed 83/83 and Chromium 10/10. The full audit is unchanged at 69 errors and 92 warnings. Next, check the page again and tackle sitting on the floor. Every cross-legged move currently has a gap of at least 23 cm under the pelvis. I will add a way to declare a floor contact there. A declaration must detect a floating or sliding seat without forcing the pelvis down through the shins, or changing the meaning of chair support. I will measure it before adapting the data.

## 12 December · Check where the weight sits

The unmodified page had zero errors in 1,596 timer samples on da94cdc. The optional mappings also passed 1,890/1,890. A new `hips` contact asks the checker to measure the gap and slide on the mat, or on the seat if there is one. A chair under empty air also fails the footprint check. A regression uses the original crossed-leg angles and catches the hovering pelvis without pushing the legs underground. Node passed 84/84. The complete audit JSON is byte-identical to the previous run because no move yet declares it.

As a diagnostic I tried a continuous hips contact across 40 floor-seated moves and nine similar yoga ones. It challenged 40 of the 49. Some, such as a rock onto the back, need to release that contact deliberately. Next, start with the ten cross-legged moves. Their shins can intersect when the knees go down and their hands can clip the knees as the body turns. Measure clearance at both ankles, check the hand paths and watch the old and new movements.

A first side-bend trial revealed 13.5 mm of bobbing under both hips and ankles. The solver raised the body to clear a planted wrist before bending the elbow to put that wrist back on the mat. I will let explicitly held hands and feet settle before they can lift a declared floor seat. This order could let an unreachable proposed contact sink through the floor. Keep the final floor check and add counterexamples for a hovering seat and a low, unplanted foot. Restrict it to moves declaring the new contact and compare the old audit.

## 12 December · Bend the elbow before raising the hips

The side-bend trial now keeps the pelvis on the mat within 0.1 mm at 15, 30 and 60 Hz. The supporting hand stays down and both ankles stay at the same height. A counterexample with an unplanted foot still raises the pelvis instead of burying the foot. The checker's report for all 451 moves stayed byte-identical. Node passed 85/85. Next, complete the crossed-leg reaches and review their silhouettes on film.

## 12 December · Ten stretches sit cross-legged

I watched all ten next to the originals. The arms sweep out to the sides on the way overhead, hands stay on the knees during torso circles and cat cow, the side bend braces one palm, and the forward walk moves each hand 9 cm in turn. The hips stay within 1 mm of the mat and the outer edges of the feet within 2 mm. The near shin is at least 12 cm from the axis of the far shin in both crossed-leg arrangements. The new views make the two legs distinguishable. At the far turn the head still needs a direction cue, and in the knee fold one forearm can draw behind a nearer-looking shoe.

I checked all ten at 15, 30 and 60 Hz. The other 425 imported records did not change. Node passed 88/88 and the audit fell to 69 errors and 87 warnings. Next, sit the five butterflies down with soles together, then address the straight-leg folds and the bent-knee twist. Watch for ankle drift, hands sliding through the shin, and feet passing through each other during side changes. I will keep the pose numbers and use intermediate poses for the transfer.

## 12 December · The knees move without pulling the feet apart

All five seated butterflies keep all four sole corners of opposite feet within 1 mm and the pelvis on the mat. The opening stretch lowers the knees 12.5 cm and the quicker flaps move them 7.9 cm. The two forward leans keep the palms with the feet as the elbows bend. All five played next to the originals, passing at 15, 30 and 60 Hz. The other 430 imports stayed untouched. Node passed 89/89 and the audit fell to 69 errors and 79 warnings.

Even though the soles meet, in the round drawing there is a sliver of light between them. Both looks currently add a hip offset all the way to the feet and a shoulder offset to the hands. When working on the rendering I will keep the contact positions fixed. Next, work through straight legs and wide straddles, checking the heels as well as hips. When the toes turn or a heel slides, fixing the whole foot would erase the movement.

For three ankle drills, showing the whole figure makes the foot just a few pixels wide. I will try an optional feet view like the existing hands view. Close framing could cut off a toe in portrait or make the camera follow the ankle. Compute one bound for both feet throughout the move and check projections in portrait and landscape, plus the whole body from the secondary view.

## 12 December · Bring ankle motion close enough to see

I watched all eight updates beside the originals. The three ankle exercises use a new `feet` view. It fits the arc once and keeps the lower shins in view. In the two pumps the knees stay still and both heels stay within 2 mm of the floor. In the circles both ankle joints stay fixed while the toes trace the path. Switching to the side view shows the whole body. I also grounded the two staff poses, two side bends and the leg roll. At the end of the inward roll the inside corners of the toes meet within 3 mm.

The tests cover all shoe corners in four aspect ratios and require visible movement at phone size. All eight moves passed at 15, 30 and 60 Hz. The other 427 imports did not change. Node passed 91/91 and the browser suite 10/10. The full audit now reports 69 errors and 75 warnings. Next, check a two-handed fold, a walk between the legs and a cross-body reach. I will check how far the palms get along the shin and avoid the illusion of a touch in only one projection.

## 12 December · A reach has a destination

I watched seven folds and twists next to their originals, then retested two folds after bringing their arms forward on the descent. The soft versions put the palms on the shins, the long sit reaches both shoes, and the straddle reaches the opposite foot with the centre of the palm within 9 cm of the toes. Both wide forward leans take two distinct hand steps. All seven keep the pelvis and both heels down within 2 mm. Their 15, 30 and 60 Hz runs passed and only the seven imports changed. Node passed 92/92 and the full audit is at 69 errors and 69 warnings.

Next, one leg folds while the other stays extended. The big risk here is a direct interpolation swapping a bent leg through a straight one. I will check the transfer in both directions, including where the last pose returns to the first, and test the gap to the opposite thigh.

## 12 December · Crossing a leg now includes lifting it over

I watched both directions of four moves beside the originals. The head-to-knee folds and the hamstring stretch straighten the first leg before exchanging sides. The spinal twist lifts the foot over the other leg and plants it beyond the knee. The elbow comes within 13 cm of the opposite knee centre while the back hand bears on the mat. Moving that hand forward fixed a wrist limit I found in the transfer. Tests follow the shoe past both leg segments and require one foot and the hips to stay on the ground, including the loop return.

All four passed at 15, 30 and 60 Hz. The other 431 imports were unchanged. Node passed 93/93. The full audit has 69 errors and 60 warnings. The leg transfers also exposed how unwieldy five lines per joint angle can get in the import overrides. I will compact that source without changing any data before tackling the remaining leaning and balancing poses. The risk is accidentally changing a string or the imported result, so I will compare parsed data and re-import into scratch.

## 12 December · One angle per line

The editable Desk Break overrides are down from 21,489 to 5,911 lines. Parsed data compared equal, all 435 moves were unchanged and `diff -qr` on a fresh scratch import printed nothing. I kept generated files in the importer’s existing format to avoid unrelated churn.

Next, check the eight exercises that lean on the hands. Holding both palms in place can shift the hips, and unpinned heels can end up sliding or getting stuck by accident. I will measure both ends of those movements, the clearances in the scissors and the support under the figure four.

## 12 December · Eight seated exercises now bear weight on the hands

I watched all eight pairs. The first camera made one side of the open-close scissors look like one leg. I changed the view, adjusted the chin on the chest opener and the emphasis on the figure four, then watched the three in blocky as well. In the straight leg lift the ankle now reaches the other knee’s height. The heel slide travels more than 40 cm with less than 2 mm of clearance. The wipers roll on both feet, and the ankle settles above the other knee before the seated figure four leans forward.

The tests require two steady wrists, a grounded pelvis and the different sole paths. All eight passed at 15, 30 and 60 Hz. The other 427 imports stayed unchanged. Node passed 94/94. The audit has 67 errors and 60 warnings. Next come the last seated balances and knee hugs. A rigid roll can pivot on the neck or drift across the mat, so I will check where it lands and what the arms hold throughout.

## 12 December · The roll reaches the upper back

I watched seven paired videos and adjusted the boat leg extension so the feet separate in projection. The easy boats now hold both shins level. The single knee hug slides a heel while both hands reach the same shin. A rolling knee hug prototype passed the checker but lifted the whole body 45 mm as it rolled from the hips onto the back. Intermediate poses now carry it through that change of support with less than 1 mm clearance at 30 Hz and over 5 cm under the head. All seven passed at 15, 30 and 60 Hz. The other 428 imports stayed unchanged.

Node passed 97/97. Browser tests passed 10/10. The full audit has 67 errors and 55 warnings, with all 40 entries in the floor-seated category clean.

I am moving the rendering work ahead of the remaining catalog repairs. In the videos a hand can meet a knee in 3D yet disappear behind it on screen. Correcting more grips against that drawing order would make the angle choices unreliable. A change to framing or shared drawing affects every move and both looks. I will freeze a visual sample and the current solved paths, compare phone and desktop sizes and check for cropping, moving mats, flicker, clarity and frame cost. Keep the two existing silhouettes, palette choices, face options and default look.

## 12 December · Fit the camera to the whole gesture

The head and upper views now use the actual shoulders, head and hands at any height. Full views also fit the supports. Each camera angle and canvas size fits the projected paths once. The existing box-only camera API still works. The first attempt clipped five blocky poses at 128 × 92. I added a pixel allowance for the ink and corrected the foot and palm extents.

I compared eight upper and eight floor poses visually. A black silhouette against white at 128 × 92 and 124 × 420 covered the key poses of all 451 moves in both looks. No full-body silhouette touched the edge after the fix. Expected crops in the detail views are checked separately, including shoe corners and fingertips. All per-entry trajectory hashes and diagnostic reports matched the pre-rendering snapshot. Node passed 100/100, browser tests 11/11. Laptop Chromium measured 60.0 fps in both looks before the drawing changes on the 656 × 492 device check.

Next, fix the floor moving with the hips, use the actual contact points for shadows and keep the grid from competing with the figure. Risks are losing references for foot sliding and making a grounded shape look like it floats. Check a static patch of mat while the pelvis moves, shoe rolls, palm supports and light and dark palettes.

## 12 December · Drawing experiments to check before shipping

The first floor pass uses one mat, a fading grid and separate shadows under the sole, hands, knees and supports. The review queue is waiting for a quiet machine. While it waits, prototype the figure changes in scratch. The main risks are losing a grip behind the body, outlining straight joints like disconnected parts, moving a planted wrist away from its solved position, or slowing phone-sized canvases. Inspect side and front views, overlaps during motion and small stills, measure frame intervals, and verify every pose still fits. Keep the two looks and the current defaults.

### Comparison page risks

While renders wait, prepare an offline page in scratch. Mixing two copies of the player can overwrite globals or register the old custom element. Wrap the executable body from the original commit in its own scope with a private window, skip that version's incorrect licence banner, and take its move JSON from the same commit, including the correct versions of both duplicate ids. Compare original and wrapped pixels and confirm no requests leave disk. Use a single playback clock, the same look and palette, and show entirely new moves separately. Include the notice for any local font.

### Checker and solver experiments to check before shipping

The queued render still waits for the other job. Prepare a separate copy for diagnostic experiments. Two risks in the remaining checks are reporting an equivalent Euler rotation as out of range, and reporting fast but even motion as a jump. Test both representations, genuine violations and motion across the wrap. Use actual timestamps and measure how far the clearance pass changes a wrist. For automatic support changes, inspect paths and comparison videos before keeping a release or timing adjustment. The mechanical thresholds for contact, reach and range of motion should stay intact.

## 12 December · Correct the release checklist

I checked the counts in the release list against both 30 Hz reports. The initial 72 hovers were on 40 moves and 15 collisions on seven. The last verified build has 36 hovers on 22 moves and three collisions on three. It still has 67 errors and 55 warnings overall. The checklist now points to the live per-move report and separates the open decisions from the implementation. This is a documentation checkpoint while the other job is active. The floor, drawing, comparison and checker experiments still need their runs.

## 12 December · A stationary mat and contact shadows

Both looks now draw the same fixed floor, a subdued grid and shadows that follow the height and position of individual hands, knees, heels and toes. The seat and its leg shadows use the same coordinates. A custom look can read the whole motion's bounds from the render state.

I watched six paired moves with sandstone and aubergine. On the bridge and bird dog the mat corners stay put as the body travels. In toe raise and calf raise the shadow stays at floor level under the rolling foot. A browser test compares every background pixel while the hips lift by over 10 cm, then checks the shadow strength at each end of both feet. Node passed 100/100. Browser tests passed 12/12. The script is 88,116 bytes raw and 34,589 gzip. Next I will check the two prototype figures in motion, especially the overlap order at a knee hug, a twist and a crossing arm.

## 12 December · Both silhouettes now follow the solved joints

Round has a continuous taper through the limbs, creases on bends, shaped palms and thumbs. Blocky uses bevelled solids with quieter seams and a sculpted foot. The shirt follows the shoulder sockets in both looks. Shoes meet the actual heel and toe pivots. There are no artificial sideways offsets on planted hands and feet. Close overlaps use perspective depth where the parts cross. The collar covers the base of the neck throughout a head roll. Both looks accept an explicit face. The defaults remain a plain Blocky and smiling Round. I lightened the far limbs on Forest, kept all eight palettes and removed six broken links to old scratch pictures from the looks page.

I watched eight pairs in motion against the pre-drawing build, in sandstone and aubergine, and compared the native palettes, Forest and close-ups. The twist shows the arm crossing the chest, the bent shins are separate on a bridge, and the neck no longer pops through the collar. Extra tests cover those drawing rules, the foot pivots, a one-sided shrug and a clipped custom face. At 128 × 92, 124 × 420 and 360 × 236 every defined pose of all 451 moves fits both looks. The three intentional foot close-ups crop the shins. Node passed 104/104 and Chromium 13/13. At a 360 × 800 mobile viewport and DPR 2, the five-second sample reported 60.0 fps and 16.7 ms at the 95th percentile in each look on the laptop. This does not measure phone hardware. The build is 87,405 bytes raw, 35,204 gzip. All 451 trajectory hashes and diagnostic records match the build before the camera work.

The frame-difference sweep at 22 fps through all 902 move and look combinations of the prototype revealed a different problem. The seated knee opening moves a foot about 16 cm in one 30 Hz step and the gate exercises jerk as they return. I will add trajectory checks and then fix the contact transition. A risk is taking away a legitimate hop or pinning a foot while the hips turn. Compare the full set of changed trajectories, exact foot positions, lift heights, holds and the loop seam.

## 12 December · Check the path between poses

The updated figures passed the real stretching vendor script in scratch. The unchanged page exercised all 20 moves with 1,596 correct time samples. With the optional six mappings the scratch page exercised 26 moves with 1,890 correct samples. No playback errors in either run.

The checker now measures displacement and the change in successive velocity vectors, including across the loop boundary. It reports the bone, time and size of an abrupt change or a large wrist correction. Range checks consider both equivalent rotation triplets, whole turns and the ambiguous axis when a limb is exactly sideways. No joint limit changed. Tests cover a fast steady sweep, a translation with no rotation, a reversal at the seam, a clearance detour, angles that wrap past 180°, just over a limit and the 15° error boundary.

Node passed 109/109. The 451 motion hashes are unchanged. The 30 Hz audit now gives 56 errors on 22 moves and 69 warnings on 47. The range checks eliminated 18 spurious joint reports. The extra path checks flagged 12 jumps and nine wrist detours. All 20 page moves are clean. Next I will measure the effect of replacing a fixed frame count with a timed release, preventing automatic replant during release and keeping the pelvis from pushing a straight knee forward at touchdown.

## 12 December · Let moving feet leave the ground

I compared 18 variations in scratch. The solver now measures touchdown across the loop boundary, releases automatic plants progressively as the limb travels, times the elbow or shin handover in seconds and keeps a free knee from kicking forward at touchdown. A standing lift releases automatic contacts. A seated shoe can follow the floor as it slides. An early version also hid a pose with the feet 40 cm underground. The existing negative test caught it. Small gaps get corrected and large penetrations remain errors.

I watched paired clips of the seated spread, climber, knee raise, shuffles, kneeling transitions, jumps and yoga poses. The cartwheel releases the second shoe now. The stage dive lands legs out instead of folding at the knees. The largest step in the seated spread fell from 16.09 to 1.69 cm at 30 Hz, with no slide during the hold. New 15, 30 and 60 Hz tests also measure support-foot drift and a 12 cm jump. All 20 page hashes stayed identical. In total 168 trajectories changed and 283 were identical. The full audit has 51 errors on 20 moves and 58 warnings on 40 at 30 Hz. It has 51 errors with 63 warnings at 15 Hz and 51 with 60 warnings at 60 Hz. Node passed 113/113, Chromium 13/13.

Next I will make the measured point, mirroring and reach calculations available to authors without shipping extra math in the player. There is a risk of confusing right-side authoring angles with world angles. Check the reflected positions of every shipped pose, recover limbs in a turned frame and remeasure the solved result. Then work through the flagged data in groups. The sphinx and low lunge still visibly lift the wrong end of the body.

## 12 December · Aim a limb and measure the result

The ES module `posable/author` can aim a wrist, ankle or point on the hand or shoe. It returns plain pose angles or a distance outside the geometric reach. It can also mirror a pose, measure landmarks and find the floor clearance under each bone. These helpers came from repeated work on the couch grips and floor exercises. They leave the runtime independent of the authoring method.

I ran the guide's example. Both palms landed within floating-point precision of 24 cm either side of centre, 105 cm up and 36 cm forward. Tests reflected every pose and waypoint in the catalog and checked the positions of all 15 joints. They also recovered both arms and both legs in a turned pose and rejected ambiguous input. The consumer without DOM libraries compiled. Node passed 119/119. The player script stayed byte-identical. Next make the same measurements available by move id or filename from the checker and include alternate bake rates in the catalog audit.

## 12 December · Inspect the same instant in numbers and pictures

The renderer and checker accept a catalog id, category/id or filename, and a zero-based pose index or a time for stills. The checker adds a selected instant to both sheet views, reports planted contacts, joint and surface locations and accepts a custom bake rate. The audit accepts the same rate and can fail on warnings with `--strict`.

At 2.71 s in the custom bird dog the 60 Hz check found the right hand and left knee planted. I opened the sheet and verified both marked views. A PNG requested at pose 2 matched a PNG at its time, 2.75 s, byte for byte. `node cli/audit.mjs --strict --fps 15 --json` returned 1 and the same 51 errors and 63 warnings as the independent script. Node passed 123/123, Chromium 14/14.

Next come the remaining floor contacts, beginning face down. The risk in each catalog edit is fixing the checker at the expense of the movement, changing which side leads, or altering an unrelated imported entry. Compare the instructions and old motion, preserve the ids and the numbered pose references, audit at three rates, inspect supports and watch both looks. Re-import the pinned upstream data after changing the local overrides and compare every catalog record.

## 12 December · Nine face-down moves now rest on the mat

I watched all nine against main in both looks. The sphinx now starts on the forearms and rises with the palms still and the elbows under the shoulders. Cobra uses bent elbows and a different hand position beside the chest. The diagonal lifts alternate opposite limbs, the Y points the thumbs up and the W draws the shoulders back. The two exercises whose cues specify two-second holds now show those holds. The leg lift keeps a long leg. The heel curl keeps the knee down.

All nine are clean at 15, 30 and 60 Hz. In the 30 Hz tests the pelvis stayed within 2 mm of the mat through every frame, including sphinx, where it had lifted over 20 cm. The head volume stayed clear and the supporting palms stayed within 1 mm of their starting positions on the two chest lifts. The importer changed exactly nine entries. Node passed 127/127. The full audit has 51 errors on 20 moves and 50 warnings on 36. Next I will check side lying, especially whether the feet actually stay together in the clamshell and whether the hand reaches the shoe in the quad stretch.

## 12 December · Let the top leg work on its own

I watched all six side-lying moves against main in both looks. The old clamshell opened the feet to 37 cm apart. The ankles now stay 9.1 cm apart while the knees separate from 10 to 36 cm. The top heel and toe stay within 2 mm of their starting points. The quad stretch brings the palm within 8.2 cm of the ankle. Open book turns the head with the top arm, leaves the lower palm still and keeps both knees in place. The side swing stays level, the lift goes up and the inner-thigh exercise raises the lower leg.

The new angles show which leg moves and the grip behind the body. All six held the lower hand and pelvis within 2 mm of the floor. All six passed at 15, 30 and 60 Hz. The importer changed exactly six records. Node passed 131/131 and the full 30 Hz audit gave 51 errors on 20 moves and 45 warnings on 31.

In open book the mat sometimes runs across the body because the spread arms set the longest dimension. Before moving on to all fours I will check how the mat is placed in other floor moves. A risk is rotating it under a seated straddle or moving it as a pose changes. Check static placement in both looks.

## 12 December · Keep the mat under a turned body

The mat follows the average direction of a horizontal pelvis over the numbered poses. Seated straddles still use the extent of the movement. I compared eight poses side by side and checked the painted path in both looks for the open book, seated straddle and a 45° diagonal. The long edge now runs from the feet toward the head in open book, and the mat stays still during the reach. Node passed 131/131 and Chromium 15/15. The script is 89,253 bytes raw and 35,929 gzip.

The hands-and-knees moves are next. The existing page version of bird dog has the right sequence, while the separate Desk Break version has hovering hand warnings. Mixing the two would change the page's timing. Keep the two records distinct, verify the number and order of each one's poses and check support points throughout the reaches.

## 12 December · Both bird dogs keep their sequence

The page version still reaches first with the arm, then adds the opposite leg. Its six poses, timings and side split are unchanged. The four-pose Desk Break version extends the pair together, now with the two-second hold its cue asks for. The easier version slides the toe back along the mat. Fire hydrant opens the knee sideways. Donkey kick turns the heel up.

I watched all five beside main in both looks. The page version looks down over level arms and back. The two sides stay separate in the new view. At 30 Hz, the loaded wrists and knees stayed within 2 mm of their anchors through all five movements and the easy reach kept its sliding shoe within 2 mm of the mat. All five checked clean at three rates. Exactly four imported records and one custom move changed. Node passed 134/134. The 30 Hz audit gave 51 errors on 20 moves and 37 warnings on 27.

Next I will look at the trunk and the hand and knee anchors as the figure rounds, arches, rocks back or threads an arm through. A risk is using joint positions alone as evidence of a readable curve in cat–cow. I will compare silhouettes in both looks, including the actual page palette.

## 12 December · Let the back curve

I tried a bend in the actual 3D cross-sections of the shirt. Drawing one outline around all sections erased the inside of an arch. Both looks now join neighbouring sections. The waist and shoulder sockets stay fixed and the maximum extra bow at the middle is 5 cm. The skeleton and collision model are unchanged. The shirt flattens at the mat when rolling onto the shoulders.

I watched paired clips of cat–cow, the rocking hug and the standing roll-down. I compared stills of 18 more poses, including the seated and prone stretches and the page holds. A new Chromium test measures a difference above 4.5 cm between the ink profiles at mid-back in cat and cow. Node passed 135/135 and Chromium 16/16. The same two page moves as before the change led the frame-difference check, single knee hug and hops. I will check those transitions up close. The five-second mobile viewport sample at 656 × 492 backing pixels gave 60.0 fps in both looks and 95th-percentile intervals of 16.7 ms in Round and 16.8 ms in Blocky. The script is 89,795 bytes raw, 36,204 gzip.

Next check the cat–cow contact positions, the forward reach under the chest and the sideways wag.

## 12 December · The reaching arm passes under the chest

I watched both cat–cows, the wag and thread the needle against main. The back now passes through level, palms flat, while the hips and head work in opposite directions in cat–cow. They move together in the wag. The first reach trial pushed the fingers through the floor between keys and lifted both knees 11 cm. The arm now lifts, rolls over and crosses behind the other planted wrist. The new front view shows the hand emerging on either side.

All four are clean at 15, 30 and 60 Hz. At 30 Hz all loaded knees and hands stayed within 1 mm of their anchors through all four. The importer changed exactly the four intended records. Node passed 136/136 and the two Chromium drawing tests passed, including the cat–cow profile. The audit gave 51 errors on 20 moves and 33 warnings on 25. Next compare the seated-back kneeling stretches and planks. The unchanged page also needs its vendor check again after these first two page moves.

## 12 December · Lower the head only in the resting stretch

I ran the stretching page's own vendor step again at 941c5e2 in the unmodified copy. The 1,596 timer checks and the separate 1,890 checks with the optional mappings all matched. The stretching repository is untouched.

The old yoga child's pose passed the checker even with both knees above the floor. I watched both versions of the stretch and the rock-back beside main. The resting head now ends 5 mm above the mat. In the rock-back the figure keeps its back long and the head high. Both shins, wrists and ankles stayed within 2 mm of the starting positions throughout all three. The importer changed exactly those three moves. All three passed at 15, 30 and 60 Hz. Node passed 137/137.

Next separate the forearm, hand and full plank positions and check each transfer of weight. It would be easy to get a straight back in the hold while pulling the hands or knees along the floor to get there.

## 12 December · Forearms and palms do different jobs

I watched the two kneeling planks against main. The forearm version starts with the elbows down, then places the shoulders above them. The yoga version puts the shoulders over the wrists instead. The hips finish within 3 mm of a line from knee to head in profile. The bearing elbows, wrists and knees stayed within 2 mm of the mat and of their starting locations. Both passed at three rates. Exactly two records changed. Node passed 138/138. The audit gave 51 errors on 20 moves and 32 warnings on 24.

In a full plank trial with both hands and both shoes planted, a 4° knee finished at 16°. I measured an unintended 8 mm root shift as a knee left the floor. The solver tries to pin the shin too, then leaves slack for a standing knee. Next I will test giving named contacts priority in this situation. This is a solver change with a risk to standing squats, seated legs and other floor moves. Compare the entire catalog before accepting it.

## 12 December · The plank straightens without moving the feet

The solver now releases an automatic shin anchor when an author plants the corresponding shoe and leaves out the knee. It also lets a leg reach full length when there is a planted palm. The standing reserve for a squat is unchanged. Before editing the plank, I compared SHA-256 digests of the baked positions, rotations, contacts and timing for all 451 moves. 449 matched exactly. The other two were seated moves with differences below 0.000001 mm and 0.000004°. No report changed.

I watched the new full plank through the hold and return beside main. The old solver on this data left the knee bent 16.2° at 30 Hz, with the knee 62 mm off a line from ankle to head. The new one gave 1.8° and 11.3 mm at 15, 30 and 60 Hz. Both ankles and wrists moved less than 1 mm throughout. Only the full plank data changed. Node passed 139/139 and Chromium 16/16. The 30 Hz audit gave 51 errors on 20 moves and 31 warnings on 23. The player is 90,005 bytes raw and 36,261 gzip.

Next check the transitions from plank and all fours to downward dog, including the heel roll. A wrong pivot would move the foot across the mat as the heel comes down.

## 12 December · The heels descend as the hips rise

I watched both routes into downward dog beside main. The old paths folded the arm through the torso or switched its depth. The new paths keep the wrists and both toes within 1 mm of their anchors through the whole loop. The heels drop 14.5 cm from all fours and 12.6 cm from plank. I compared six views and picked a lower angle that keeps the head visible between the arms. The two starting positions are still different.

All three sample rates were clean, the importer changed exactly the two intended records and Node passed 140/140. Next join the kneeling, prone and inverted positions for the longer yoga flows. A risk is that good individual poses can still skate or pop when a foot tucks under or the weight shifts to the belly. Follow the contact points across each handover and the return to plank.

## 12 December · Keep the hands in place through a full sun salutation

I kept the five numbered poses and their timings. Between them the knees touch down, the feet roll over, the belly meets the mat before the chest lifts, and the toes tuck under again before the hips rise. I watched both directions of the cobra stretch and the entire 11.2-second sun salutation beside main, including the return to plank. The first path lifted the wrists by more than a centimetre at the tuck. An eased transfer brought that below 1 mm of movement in all three rate checks.

Loaded knees stayed within 3 mm of the mat in both flows. In the longer sequence the knee centres travel about 16 mm along the mat as the shins turn over, within the contact tolerance. In the shorter one the knees stayed within 2 mm of their anchors. The importer changed exactly the two intended records. Node passed 141/141. The audit gave 51 errors on 20 moves and 27 warnings on 20. Next check the alternating heel drop, small prone lifts, the kneeling reach and the other yoga poses still using a tilted pelvis for a camera angle.

## 12 December · Both heels are visible

I watched three more yoga moves in both looks against main. I widened the pedalling stance and tried six angles before picking a rear three-quarter view. The highlighted shin bends and the other heel lowers. Each heel now moves about 12.5 cm, while both toe edges and wrists stay put within 1 mm and the hips within 4 mm. Baby cobra lifts the chest less than gentle cobra. The small locust raises both feet about 5 cm off the mat for the requested two seconds. The hands rest at the sides.

All three passed at 15, 30 and 60 Hz. The importer changed exactly those three moves. Node passed 143/143. Next finish the two kneeling reaches and check whether the hands actually hold the feet in happy baby.

## 12 December · A planted knee supports both kneeling stretches

The first side step lifted the supporting knee 17 cm. The hips now shift 8 cm over it before the other leg unfolds. In gate pose the supporting knee and ankle stayed within 0.5 mm of their anchors at 30 Hz, and the low lunge within 2 mm. The low lunge plants the front foot before pressing forward almost 20 cm. I kept all four pose indices and the two- and three-second stretch holds, added a brief upright pause and allowed 1.8 s for the side stretch instead of 1.5 s to slow the arc of the arm.

I watched both sides against main in both looks, including the return. The importer changed exactly the two intended moves. Both passed at 15, 30 and 60 Hz. Node passed 144/144. The full audit now reports 51 errors on 20 moves and 25 warnings on 19. Next check if the hands can meet the feet in happy baby, then finish the offline comparison and the stretches it shows.

## 12 December · A grip the checker could not infer

The source asks for the feet to be held through a gentle rock. The old move passed, yet the palm centre was 57.6 cm from the ankle. Both hands now stay within 3.6 cm of the outer shoe edges through both directions of the rock. The soles face upward, the knees stay wide and the low point of the pelvis stays within 5 mm of the mat. I gave the release time to pass through the centre before lowering the legs. I watched both versions in both looks and tried twelve angles to keep the head visible.

Only happy baby changed on import. It passed at 15, 30 and 60 Hz. Node passed 145/145, browser 16/16 and the full audit still has 51 errors and 25 warnings. The checker cannot tell whether a sentence about holding the feet is true. The new test measures that particular grip.

Next bring the comparison into the tree. The first offline prototype loaded all drawings but a font preload failed on disk. Check the font, layout shifts, both duplicate IDs, mobile sizing, the fixed baseline and scrubbing before keeping it. I will give the remaining timer moves priority before the rest of the catalog, so the review page shows the whole routine first.

## 12 December · One comparison, two live players

[The comparison](../pages/before-after.html) opens locally with all 20 moves named by the timer plus two foot exercises. Both figures start in the page’s round look. Switch both to blocky or the dark palette, drag the shared slider, slow down, use arrow keys or choose Play all. Six new moves have their own previews. Each side uses its own player, camera and data. Where timing changed, the old side follows the new one's poses and holds. Matching only by percentage had the two figures changing legs at different times.

I checked the wrapped executable body byte for byte against the archive of e4175d9. For each of 22 entries I compared five frames, both looks and both palettes to the unwrapped script. All 440 RGBA buffers matched. Every original move object matched, including the timer versions of bird dog and glute bridge. No video files are needed. The snapshot is outside the distribution, reproducible with `node cli/build-baseline.mjs` from a checkout with that commit.

A font preload hit the browser’s local-file restrictions. Embedding the licensed font in CSS and starting it early eliminated the failed request and the first-paint shift. Chromium recorded no layout shifts or outside requests at 2560×1080, 2560×1440, 1280×840, 880×860, 620×820, 360×800 and 320×640. I also switched figures, palette and moves in offline headless Firefox at 1280×820 and 360×800. Browser tests passed 18/18 with new checks for every synchronized defining pose, playback, keyboard use, the playlist, scrubbing, high pixel density and reduced motion.

Next check the remaining page motions, starting with the neck and shoulders. The risk is making a palm reach its goal by cutting through the head or giving a shoulder roll a direction the page cannot reverse. Keep the existing side and pose order and measure the whole path.

## 12 December · The exercising hand rests on the far side

The pre-change side stretch required the clearance solver to move the wrist as much as 23 cm. I rotated the forearm and wrist and guided the hand over the crown before bringing it down. The palm now faces the head 11.6 cm across from centre and 8.1 cm above it locally, 14.2 cm from its centre overall. There is no arm correction. The opposite shoulder stays still during the hold. The half-circle takes the chin forward between the two sides. The pose numbers and durations are unchanged.

I watched cream and dark arms take their turns in both looks against main. Node passed 147/147. Both moves are clean at 15, 30 and 60 Hz. The importer changed only the half-circle. Whole-library counts are unchanged. Next fix the small arm circles. The old 25 cm up-and-down motion has just 2.3 cm of travel in depth at the palm, and the same issue occurs in the seated and marching versions. Check the diameter, direction and camera projection as well as range of motion.

## 12 December · The circles go through depth

The wrists in the standing, marching and chair moves now trace a full turn with radii of 11.1 to 11.3 cm. Measuring relative to the shoulders prevents a sway of the body from counting as a circle. I turned the camera until the paths read from a 276 × 210 player and kept both shoes in the chair view. In the march one foot lifts 10 cm as the pelvis shifts 4.8 cm toward the other. The shoulders themselves now roll in a 4.7 cm radius while the head stays still. Forward and back give opposite turns.

I watched all six paired against main in both looks. Node passed 149/149. The new tests measure radius, direction, projected travel, head stability and foot contact. Six imported moves changed, all clean at 15, 30 and 60 Hz. The catalog remains at 51 errors and 25 warnings. The timer can still run the small arm circles backwards for the second interval.

Next check hand placement and weight in the standing stretches. A side switch risks swinging a hand through the ribs or dragging a foot. Watch both switches and test the anchors before keeping them.

## 12 December · A hand stays where the instructions put it

In the side stretch the resting palm used to drop 9.2 cm relative to the hip. Now it stays within 5 mm of the same spot throughout the bend and the return. The hips shift 5.5 cm away as the other palm reaches past the head. I made the two sides symmetrical and gave the return 1.4 seconds so the arm can come down without cutting across the torso. Both feet are flat. The back extension now keeps both palms behind the waist within 4 mm of their targets and the gaze level. It holds for the two seconds in the source cue.

I watched both looks against main through the switch and both returns. I tried side, rear and three-quarter views of the back extension. A close rear angle keeps both hands visible on a small screen. The timer still uses the original six and two pose indices. Node passed 151/151 and Chromium 18/18. The two moves passed at 15, 30 and 60 Hz. The audit still reports 51 errors and 25 warnings.

Next the roll-down and squat. A bent torso can make the arms point the wrong way. Measure gravity against the hanging forearms, the order the head and hips move and the direction of the forearms during the squat.

## 12 December · Gravity gives the cue

I bent the hips and knees as well as the spine for the roll-down. The chin dips before the pelvis travels and comes up last, with the wrists within a centimetre of the shoulders front to back. At the fold the hips are 14.2 cm farther back and the palms are 24.8 cm above the floor. In the shallow squat the forearms start horizontal and forward and turn straight up before the Y. The elbows stay at shoulder height for that quarter turn and the bent knees stay put. Both moves keep all four heel and toe centres on the floor.

I watched both looks against main and checked five angles for each. The two moves passed at 15, 30 and 60 Hz. Only the roll-down changed on import. Node passed 153/153 and the audit still reports 51 errors and 25 warnings.

Next the small hop. In the old data the toe moved about 8 cm both sideways and backwards on takeoff. The timer gives the figure 1.5 seconds per rep. The risk is extending the hang time while it waits for the next rep. I will put the extra time on the ground and measure the flight and both toe positions.

## 12 December · A short flight inside a 1.5 second hop

The heels rise first. Both toes stay on the ground until takeoff and touch first on the way down. They now travel less than 1 mm horizontally at 30 Hz, with 7.6 cm clearance at the top. I used the page's actual 1.5 second repetition, including the dip and settling. The pelvis follows the short free-flight arc within 3 mm at 30 and 60 Hz. This tests that specific animation, without adding a physics engine.

I watched a 30 fps recording against main in both looks. The move is clean at 15, 30 and 60 Hz. Node passed 154/154, browser 18/18. The 451-move audit stays at 51 errors and 25 warnings. The largest isolated pixel change for this hop in a 24 fps screen scan fell substantially.

Next inspect the biggest remaining change in that scan, at 4.158 seconds into the single knee hug. A large pixel difference might mean a layer changed order or a colour changed, even where joints travel smoothly. Isolate that first. Avoid changing the general drawing order for a single exercise without a reproducible case.

## 12 December · The timer passes and the hold arrives abruptly

At 9ff99d7 I ran the archived stretching page's own vendor command against the clean branch. It copied 20 moves, including 10 from Desk Break. In the unchanged app over file URLs, all 76 mapped timed segments rendered at seven sample times in three configurations. All 1,596 helper results matched the page clock, with no rendering or lifecycle failures. Adding just the six optional mappings to a separate copy yielded 29 of 29 exercises with a figure, 26 distinct moves, 90 segments and 1,890 matches with zero failures.

The frames on either side of 4.158 s in the single knee hug show no layer swap. The moving wrist was still covering 20 mm in the last 1/30 s before the pause at 4.2 s, followed by no movement. In moves that use smooth curves, 77 of 172 arrivals and departures I measured at holds or one-shot ends had a joint travel over 10 mm on that nearest step. The median was 8.75 mm. The reason is in the interpolation. Repeating the end pose on one side of a Catmull–Rom segment halves its tangent. It does not give a zero tangent as the comment says.

Next prototype an actual stop. The risk is higher peak speed elsewhere in the segment or losing a grip as two joints travel different paths. I saved the 451 pre-change hashes and measurements before editing. Compare hold speeds, time codes, contacts, diagnostic counts, paired videos and tests. Keep the public timer boundaries intact.

## 12 December · A hold starts with a slowdown

The new curve sets both tangents to zero at a hold, including a hold across the loop boundary. One-shots ease out of rest and back into it. Finger bends, lift and focus share the slowdown. Of 172 smooth arrivals and departures in 45 moves, the number with a joint still covering more than 1 cm on the nearest frame fell from 77 to zero. Median travel fell from 8.75 to 2.71 mm, the 95th percentile from 31.51 to 7.01 mm at 30 Hz.

The first version broke two existing tests for peak palm speed. I redistributed the reach in the single knee hug without moving the timer boundaries, gave the crossed-leg grips and five long side or kneeling reaches more time and kept the tests intact. The supporting knee in gate pose lifted 5.1 mm after taking out intermediate stops. I altered how the other leg unfolds. The knee and ankle are now within 0.9 mm of their starting points at 15, 30 and 60 Hz. I watched all eight reworked moves beside main in both looks. The figure plants the stepping foot before the bend and doesn't snap to a halt on the return.

`npm test` passed 156/156 and `npm run test:browser` passed 18/18. The 451-move sweep at 30 Hz still has 51 errors and 25 warnings. The script is 90,036 bytes, 36,285 gzip.

Next work through the remaining standing, dance and comic moves. Replacing a 90° turnout with one smaller number could leave a heel in midair or twist the planted foot. Use the actual ankle, knee and toe positions and compare the videos. Keep joint limits and checker thresholds intact.

## 12 December · Tree poses show where the foot rests

The kickstand used to leave the hands 37 cm apart, and the calf variants brought the shoe through the other leg. In six adaptations the figure now shifts over the supporting shoe, lifts the other foot, opens the knee and places the heel beside the ankle or the sole at the calf. The palms meet within 1 mm in the chest versions. The low toe is within 1 mm of the floor. The planted heel and toe stay within 1 mm at 30 Hz. I added the other side to easy tree, which said to switch and previously showed one side.

I watched the six paired clips in both looks, checked three angles at the wrist turn, and checked all six at 15, 30 and 60 Hz. `npm test` passed 157/157. At 30 Hz there are now 35 errors on 14 moves, 25 warnings on 19 moves and 421 completely clean.

Next use the same measured weight transfer in open gate and single-leg work. Check which of the other balance exercises actually get the heel or fingers to the target, including ones with no warnings.

## 12 December · The clock taps actually touch down

On the first tap of clock reach the lowest point on the moving shoe was 12.4 cm above the floor, despite a clean report. All three taps now reach within 2 mm. The shoe clears the floor by more than 6 cm in between. The support leg and spine stay within 1 mm. The opposite palm in single-leg cross reach used to miss the knee centre by 18 cm. It now rests 7.3 cm above it and clears the chest on the way.

I watched 11 balances side by side in both looks. Reframing the clock separates the forward and side taps. In open gate the thigh turns about the hip at a consistent height. The instruction says five per leg, so the sequence now shows both legs. The knee raise holds three seconds as written. The first airborne heel and airplane paths lifted the support heel by 1 to 2 cm. I adjusted how the toe comes off the floor and checked both support edges throughout each rep.

All 11 pass at 15, 30 and 60 Hz. `npm test` passed 161/161. At 30 Hz 423 moves are clean with 34 errors on 13 moves and 24 warnings on 18 moves.

Next check the heel-to-toe sequences, side steps and hand supports. The risk in placing one foot in front of the other is sliding the rear foot to make room. Verify both steps and the loop seam.

## 12 December · One foot moves while the other takes the weight

The rear ankle moved almost 14 cm sideways in heel-to-toe stand, and the heel and toe missed by about 5 cm. The new walk, stand and arm swing put the heel within 3 mm of the other toe. The centre of each sole edge on the supporting foot stays within 1 mm throughout each step. The walk lifts the shoe 11 cm, compared with 7 cm in the slow placement. I tried five camera angles and watched both sides in both looks.

Side step now holds the new position for two seconds with the hips over the new footprint and the other foot more than 9 cm off the floor. The figure plants that foot before stepping back. The in-place weight shift keeps all four sole edges planted. All five moves pass at 15, 30 and 60 Hz. `npm test` passed 163/163 and the final balance and loop seam checks passed 9/9. No change in audit counts.

Next five balance exercises with instructions to hold a support. Check the swing clears both the chair and the standing leg.

## 12 December · A visible handhold for the balances

Five cues call for a steady support. The figure now holds a chair back while shifting onto one leg. That makes 18 standing moves with a visible handhold. In the first video, the chair hid one of the held feet. I tried five views and rewatched both looks against main after changing the angle. Tests guard the palm, both planted shoe edges, clearance from the near chair post and standing shoe on each swing, and the prescribed three-second holds. The hinge folds from the hips and the free arm hangs down.

All 26 balance moves are clean at 30 Hz. The five changes also pass at 15 and 60 Hz. `npm test` passed 164/164.

Next the wide squat, goddess, inner thigh and standing toe tap, then the warrior family. Check knee direction, the path of a turning foot, fixed footprints and the contact point of each reaching arm. A straight side bend can also overtax the spine in the model. Use the pelvis to distribute the bend.

## 12 December · A shift onto the bent knee

The inner-thigh stretch now shifts the pelvis 15.8 cm each way. Previously the hips stayed in the centre. The wide squat and goddess lower the hips 7 to 9 cm. The leading knee in all three projects within 6 mm of the centre line of the shoe at the bend. All four sole edges stay within 1 mm. In the toe taps, the forward toe used to stop 11 cm in the air. It now reaches within 1 mm. I watched both directions against main in both looks and switched to a more side-on view to separate the shoes on both taps.

`npm test` passed 166/166. All four pass at 15, 30 and 60 Hz. At 30 Hz 426 of 451 are clean with 26 errors on 10 moves and 24 warnings on 18.

Next try named heel and toe contacts for turns. A fixed shoe locks the heading. A rolling shoe switches edges when the foot goes through flat. Neither describes a turn about one edge. The risk is changing existing solves or claiming contact when the opposite edge touches down. Check all previous frame hashes and diagnostics before using the feature in moves, and test actual toe and heel positions through the whole turn.

## 12 December · A turn around one point

Authors can declare `heelL`, `heelR`, `toeL` or `toeR`. The point the solver holds is the same edge centre the checker and `measure` use. The other end can turn and rise. An extreme toe turn used to drive the tip through the floor in my prototype. Now tilt is limited by the actual tip and sole geometry. Conflicting contacts for one shoe produce a schema error.

I saved a complete frame and report scan before the change. All 451 hashes and diagnostics match after it. In 15, 30 and 60 Hz trials the free edge swept more than 18 cm and rose over 5 cm. The fixed edge stayed within 0.00001 mm. Lifting only the specified edge and leaving the other one down produces a checker error as intended. `npm test` passed 170/170 and `npm run test:browser` passed 18/18. The classic script is 90,795 bytes, 36,583 gzip.

Next apply this to the four wide yoga turns. Check the rear foot through the transfer and test the grips against the limb the cue actually names.

## 12 December · A turn, a bent knee and a reach

The four wide yoga turns now plant both heels, lift one forefoot at a time and go back through standing before the next side. The three bent-knee poses put the knee within 1 mm of the ankle in plan view. Reverse warrior slides a palm 14 cm down the back thigh. In extended side angle the forearm rests across the front thigh and the other arm continues the line of the back leg. In triangle the hand is 17.8 cm along the shin from the knee, 6.7 cm from its axis. A 27° pelvis tilt lets the spine stay within its existing range.

I watched the whole sequences in both looks against main. The side-angle return was quick in the first pass. Another intermediate pose cut the biggest wrist step from 9.6 to 4.4 cm at 30 Hz. The four pass at 15, 30 and 60 Hz. `npm test` passed 173/173. At 30 Hz 430 of 451 are clean with 10 errors on six moves and 23 warnings on 17 moves.

Next forward and reverse lunges. The risk in an upright step is moving the supporting foot to achieve the reach. Track both ends of each shoe and check the loop back to the first side. Then consider a wall support for the standing calf stretch.

## 12 December · A clean check can still miss a floating foot

Warrior I and both standing lunges passed on main, despite the entire front shoe being 12.7 cm above the floor at the bend. The new moves step out, plant the shoe, then bend the knee over the ankle. The hip stretch and raised-arm stretch now show both sides, as does the reverse lunge. The reverse lunge pushes off the back toe into a high knee and swings the opposite arm. In warrior III I moved the camera after watching one arm cover the head, then narrowed the reach after a test showed the two arms diverged.

I watched all five against main in both looks. Tests verify the front shoe and rear toe stay within 1 mm during the bend and the base foot holds through the high knee or reach. All five pass at 15, 30 and 60 Hz. `npm test` passed 176/176. The catalog diagnostics are unchanged.

Next add a wall for the calf stretch. The old cue explicitly says both hands on the wall and back heel down. In the old bend there was no wall and the heel stayed 10 cm up. A vertical support changes the axes for palm slide and lift. Check both axes at several wall angles, avoid hiding the figure behind the panel and compare all old solves and diagnostics before adapting the move.

## 12 December · A wall for standing exercises

A wall can now support a standing figure. It takes its heading from the first pose. The palms flatten, the fingers point up and the first touch sets their height and spacing. Both looks draw the same plane, with shadows beneath the palms. The wall is translucent so the figure remains visible when you turn the camera. The checker measures slide along the wall and lift away from it. It also checks for penetration, even with both palms exactly planted.

All 451 frame hashes and full reports match the pre-wall scan. I tried five headings and deliberately introduced 8 cm of vertical drift, 10 cm of lift and a miss off the edge. The checker distinguished them and caught a head pushing through the wall by over 5 cm in a deeper lean. Pixel checks from 0°, 38° and 180° found both wall and shirt in each look. `npm test` passed 179/179, `npm run test:browser` passed 19/19. The classic script is 92,953 bytes, 37,414 gzip.

Next apply this to the calf stretch, planting the back toe and front sole as the rear heel comes down and keeping both palms fixed through the change of side.

The first trial lowered the heel but still bent the back knee 12.35° when the authored bend was 6°. The solver keeps standing knees soft by default. Allow full leg length only while braced on the new wall. Watch for knee snaps through the step and check the other moves again.

## 12 December · Both sides against the wall

I watched the whole calf stretch against main and went back over the weight transfer at closer intervals. The figure starts with the back heel raised 9.1 cm. The heel now comes down to the floor, the knee straightens to about 6°, the torso leans forward and both elbows bend. The feet come together before the opposite leg steps back. Through each bend the front sole and rear toe stay within 1 mm. The hands stay that close to their original spots throughout.

All 451 old frame hashes and diagnostics still matched before I changed the move. Only this one changed on import. It checks cleanly at 15, 30 and 60 Hz. `npm test` passed 180/180 and `npm run test:browser` passed 19/19. The script is 93,028 bytes, 37,443 gzip. The audit still finds 10 errors and 23 warnings across 21 of 451 entries.

Next tackle arm swings, skating steps and knee taps. A straight interpolation from an overhead reach to a backswing can run the wrong way through the shoulder. Guide the path and check where the hands actually pass the torso.

## 12 December · Four swings

The skier now swings down in front of the chest and back past the hips. The old arms took the short way behind the shoulder through a 125° bend. The cross tap meets the opposite knee within 8 cm. In the loose twist the shoulders lead the hands and the arms wrap around opposite sides of the waist. The largest wrist correction fell from 27.2 to 4.9 cm. The skating step moves between a fixed left and right shoe. In the first pass the planted knee drifted almost 10 cm inwards at the handover. Adjusting the direction of the bend brought that below 2.5 cm throughout. Slowing each side to two of the old beats puts the landing on a frame at all three sample rates.

I watched both looks alongside main and changed the skater's angle so the back leg stays visible on both sides. `npm test` passed 184/184. All four pass at 15, 30 and 60 Hz. At 30 Hz 434 of 451 are clean with eight errors on five moves and 20 warnings on 14.

Next the wave, twist, swims, floss and disco moves. A full arm circle can take the shortcut through an impossible shoulder angle. Follow the actual route out to the side and back over the top, then check every intermediate frame.

## 12 December · A wave across the shoulders

I measured eight height peaks from one fingertip to the other. The wrist rises, then the elbow, then each shoulder in turn. They reverse in the same order. A round trip takes four beats at the original 90 bpm. The twist turns the hips and shoulders in opposite directions over two still feet. For the two swims a bent elbow now leads the recovery out to the side while the other hand pulls forward and down. I watched the new moves alongside main in both looks and tried several angles. The dance shows the stroke from the side and the air swim shows the head turn from the front.

All four check cleanly at 15, 30 and 60 Hz. `npm test` passed 187/187. At 30 Hz 438 of 451 are clean with two errors and 18 warnings on the remaining 13.

Next the disco point calls for a single finger. The five hand shapes couple all four fingers. Add an optional way to override individual fingers and turn the thumb, useful for hand exercises too. The risks are changing existing glides, moving a finger that should stay still or missing a one-finger jump in the checker. Compare the old geometry and rendered pixels first, then test the new motion from both sides.

## 12 December · One finger at a time

A hand shape can now set individual fingers on top of a shared bend. The thumb has a separate control. `measure` reports each detailed fingertip in world coordinates and the checker catches abrupt changes of a single digit. The new finger roll example closes one finger at a time, closes the thumb last and then opens in reverse. I watched it in both looks and checked the pointing pose with the CLI.

All 451 earlier motions and reports matched. In Chromium every pixel matched the prior build on all 385 frames of the tendon glides in each look. `npm test` passed 191/191 and `npm run test:browser` passed 19/19. The script is 94,192 bytes, 37,943 gzip.

The close-up exposed an earlier mistake. When an upright palm faces the viewer the thumb belongs towards the centre of the body. The earlier geometry put both on the outside. Correct the handedness next. There is a risk of opposite thumbs meeting or overlapping once they face inwards. Check the entire glide, the full figure and the small ordinary hands.

## 12 December · Which way the thumb faces

The small round hands and detailed hands now agree on the thumb side. The bevelled hand has a thumb in its silhouette as well. I lowered and separated the wrists in the glides, kept them in line with the forearms and turned the palms inward enough to see the knuckle bends. The thumb now wraps across a closed fist after clearing the fingers. The first path went through the index finger while the hand was closing. I changed the arc and tested the gap in every transition between the five shapes.

I watched the finger roll and a full left and right glide in both looks. The pause lengths and indices are unchanged. A pixel test locates each thumb in the full figure. All 451 moves fit in both looks at three sizes on every numbered pose, allowing the close-ups to cut off the rest of the body. `npm test` passed 193/193 and `npm run test:browser` passed 20/20. The script is 94,469 bytes, 38,036 gzip.

Next check the point across to the other hip and the front and back arm paths in the two floss dances. A hand that cuts through the ribs can force a large correction and make the on-screen point miss. Measure the direction and position of the fingertip.

## 12 December · Four dances

The pointing index finger now reaches up on a diagonal and down past the opposite hip while the other hand rests on the waist. The 104 bpm move does eight on each side as its cue asks. The one-arm version keeps its one-second loop. The largest wrist correction in the longer point was 5.3 cm. In the two floss dances the arms now swing against the hips with a path past the front and back of the waist. I watched both looks against main, including the switch. In the fast version the first trial hid an arm for half a beat. I changed the route to swing the arms forward together, then alternate which passes behind, and gave it six swings in 2.4 seconds.

Only those four of 435 imported moves changed. The new tests measure the direction of the fingertip, the number of cycles on each hand, straight arms and stationary soles. `npm test` passed 195/195. At 30 Hz 442 of 451 are clean with two errors and 14 warnings on the remaining nine.

The long dance illustrates a maintenance problem. The editable overrides have grown to 22,550 lines. Repeated and opposite-side poses should have a single editable source. Next let the importer expand a reference to an earlier pose. The risk is copying the wrong side, inheriting a hold or changing some unrelated movement. Keep the player data fully expanded and compare the entire import with the current one.

## 12 December · Keep repeated sides in sync

The Desk Break importer can now copy or mirror an earlier pose with a few edits. There are 55 copies and 93 mirrors across 72 moves, including the disco switch. That removed 4,331 lines from the editable file. A fresh import of all 435 moves to scratch gave an empty `diff -qr` against the previous generated files. No bytes changed downstream.

`npm test` passed 198/198. It now checks every replacement sequence against its generated data and rejects cycles, forward references and mixed copy and mirror edits. The full catalog at 15, 30 and 60 Hz now has 18, 14 and 11 warnings respectively and the same two errors at each rate. All the remaining cases are in the comic exercises.

Next the bow, fist pump, keyboard and loose-arm shake. Check the direction through the shoulder and the path of a wrist as a punch reverses. Very quick reversals can look violent at low frame rates and a straight line to the belly can run through the ribs.

## 12 December · Four gestures

On main the arm had to move 31.2 cm out of the body's way in the bow. It now sweeps out, comes forward and rests on the belly within 1 cm. The other arm was hidden by the head in my first video. I changed the camera to show both. The fist closes, reaches overhead and comes down as the opposite knee rises. The two palms in the seated gesture descend together to about 72 cm, and the hands in the shake trail the turning shoulders. None of the four needs an arm correction at 30 Hz.

I watched all four alongside main in both looks. The first low keyboard pose and the fastest twist failed the low-rate motion check. The new versions pass at 15, 30 and 60 Hz. `npm test` passed 202/202. The 30 Hz audit found one error and 11 warnings on six moves with 445 entirely clean.

Next the moonwalk, the last joint error. The planted toe must carry the body while the other sole deliberately slides. The risk is accidentally pinning the sliding shoe or leaving it above the floor. Measure both sole edges through each transfer.

## 12 December · Four steps back

The moonwalk was the final joint error. The first replacement passed the checker but let the toe skid almost 2 cm during the handover. I changed the contact timing to hold both toes while the heels exchange heights. The straight leg now glides back 40 cm in each of four steps. The heel and toe stay within 1 mm of the floor, and the supporting toe stays within 1 mm of its starting point at 15, 30 and 60 Hz. The raised hand at the end no longer covers the face.

I watched both looks against main including a slower pass over a single step. `npm test` passed 203/203. At 30 Hz the whole library now has **zero errors** with 446 clean moves and 10 warnings on the other five.

Next the kneeling drop, the floor kicks and the quick alternating hops. A leg straight through the mat can make the pelvis pop up. Watch the supporting knee and the back on the ground, and test at the lower sample rate too.

## 12 December · Short contacts

The kneeling drop used to finish with both knees 11 cm in the air. It now rolls forward over the toes until the knees touch. In the floor kicks the opposite palm now reaches the floor within 1 mm and the back stays down. In the fast steps one toe takes the weight while the other knee is up. There was previously at least 6 cm between the floor and either foot. It still has quick flights between contacts. The editable file uses the same mirror and copy shorthand for repeated sides here and in the preceding gestures.

I watched all three against main in both looks, including the contact changes at slower speed. Adjusted the angles to keep the near knee out of the way and spread the arms so the far hand is visible. `npm test` passed 206/206. A repeat of the eight gesture tests also passed with a tighter check for the hand flap. At 15, 30 and 60 Hz the full run found no errors and 9, 8 and 6 warnings respectively.

Next the theatrical faint. The original plant stays active as a foot turns over onto its side, beyond its range of motion. The risk in releasing it is a slide across the ground. Check the switch to knees and side, the hand reaching the forehead and the final low arm under the head.

## 12 December · Before changing knee support

With the toe release fixed, a new motion turned up a solver fault. Even with the knee centre authored to stay in the same place, the floor pass follows a changing patch on the rotating shin. That pushed the knee 6.6 cm sideways and failed the checker. The checker uses the joint centre. Next use the same point to keep a declared grounded knee in place. The risk is shifting a foot or hand on earlier kneeling moves. Compare every existing trajectory before accepting the change and check the supports through each transition.

## 12 December · A turn on a planted knee

A declared knee now anchors at its centre once it touches down. In an isolated left or right roll the old solver moved the knee 48 mm sideways. It now stays within 1 mm. Before adapting any moves, 437 of 451 trajectory hashes stayed identical and 13 more changed by less than half a millimetre. The exception was the sun salutation. Removing the old 15 mm knee drift put its wrists just outside their range and altered an elbow by 53 mm.

A 13 mm adjustment to the shoulders as the chest lowers and rises kept the wrists in range. The palms stay within 1 mm and the knees within 2 mm on the forward axis through this change at 15, 30 and 60 Hz. I watched it and the shorter flow in both looks. `npm test` passed 208/208, `npm run test:browser` passed 20/20. No new issues in the audit. The script is 94,547 bytes, 38,066 gzip.

Next finish the faint with the stable knee and check that avoiding the head does not push the lower hand through the floor.

## 12 December · A supported faint

The old body finished with the hip joint 44 cm up and the hand beside the hip. The gesture now reaches the brow, keeps both toes steady through the kneel and rolls over the left knee. The head rests on the extended arm. I changed the angle of that arm during the turn so the shoulder clears the head on the way down. In both looks the ending reads from the front and the side. The hip, arm, hand and lower shoe all finish within 2 mm of the floor. Knee drift during the roll was under 1 mm.

I watched it against main. `npm test` passed 209/209, including the brow and toe positions at 15, 30 and 60 Hz. The 30 Hz audit has 448 clean entries, no errors and six warnings on three moves.

Next the staged falls and flips. These are watch-only examples in the source. Keep their cautions. The danger in fitting a rotation to floor height is that a swinging limb changes the path of the whole airborne body. Check height, travel, the order of contacts and the frame either side of landing. If a change to the solver is useful for other jumps, isolate it from moves that do not ask for it.

## 12 December · Before changing airborne motion

In the old data, `lift` sets the distance of the lowest body point from the floor. When an arm or leg swings through during a jump that makes the whole body follow that limb. I will keep the existing meaning of `lift`. Try an opt-in airborne pose between takeoff and landing, with a parabolic path for a weighted centre of this particular drawing. This is a visual approximation. The risks are a new flight affecting old automatic contacts, hiding an impossible landing or changing a short hop with the sampling rate. Compare all existing move hashes, check the arc numerically with straight and tucked legs and make sure a bad arc reaches the checker.

## 12 December · Jump arcs

Added `airborne: true` for one or more poses or waypoints between takeoff and landing. The solver releases contacts and follows a parabola through the drawing's weighted balance point. It adjusts the hips as legs tuck and arms swing. The weights approximate this figure. The checker reports a flight crossing the floor by more than 1 mm, including a deliberate test that extends the legs too soon. The existing `lift` still means height over the floor or seat.

A prototype moved by 1.8 cm at the end of a 125 ms hold at 15 Hz. Moves using this feature now sample exact key times and the checker uses the elapsed time between successive positions. Takeoff and landing come from the settled contacts. I checked the curve between frames and through two consecutive flights at 15, 30 and 60 Hz. In the [tuck example](../examples/tuck-jump.json) both feet return to the same spot within 1 mm. I watched it in both looks and brought the knees up to the waist.

All 451 earlier move hashes and complete checker results matched the previous build. `npm test` passed 214/214, `npm run test:browser` passed 20/20. The script is 97,488 bytes, 39,264 gzip.

Next apply this to the two staged falls and the flip. The first prototypes landed too abruptly or let a heel hit before the hips. Inspect the flight and ground phases separately, including the lowest limb and joint speeds around impact.

## 12 December · The staged falls

The first landing let the heel hit early and lift the hips 6.6 cm off the floor. The stage dive now tips over fixed heels and travels backwards. The slip takes a full step before one leg flies forward. Each fall follows one arc, then rolls onto the back with both palms and shoes finishing within 1 mm of the floor. The original watch-only cautions stay on both.

I watched both looks against main, then replayed the contact changes more slowly. Tests cover each flight, the order of the landing and the final hand and foot positions at 15, 30 and 60 Hz. `npm test` passed 215/215. The full 30 Hz audit found no errors and a single warning on the backflip. 433 of 435 imported moves were unchanged in this step.

Next the full rotation. The first flip prototype put all the speed change into the moment the feet hit the floor. Check the rotation rate and how far the knees give on both sides of that contact.

## 12 December · One backward turn

The original flip started folded and the feet and hands changed direction sharply as it turned. The figure now swings its arms through a crouch, turns around a fixed axis through one flight, lands 48 cm back and bends before it stands. I tried different timings and angles, measured changes in velocity, then watched both looks against main. A more front-facing camera separates the feet and shows both hands at the end. The test measures a complete turn, the raised knees, the spot the toes land on and the bend after contact. The source caution stays.

`npm test` passed 216/216. **All 451 moves passed with zero warnings at 30 and 60 Hz.** The 15 Hz run has only the cartwheel left. The usual 30 Hz audit covers 62,651 baked frames.

At a coarser 12 Hz the flip still triggers a velocity warning. The ordinary 12 fps video uses the 30 Hz solve. The risk in a low-rate solve is a very short span with no sample between its ends. Probe whether a limb can cross the floor unnoticed. If so, include the missing interior sample while keeping the frame budget and all the checks. Then finish the cartwheel.

## 12 December · Before changing the cartwheel

The original rolls the body in the air with the arms up. The written cue names four successive contacts. Map the first half onto one shoe and then one hand, keep both palms down through the middle and mirror the exit. A wrist at its limit can force a jump elsewhere in the body. Measure both the supporting wrist and its palm during the handover and watch the free foot. Keep this trial in scratch until the flight sampling check is finished.

## 12 December · Short flights

A test move clears the floor at both ends of a swing but passes 13.8 cm through it midway. At 12 and 15 Hz the old bake missed the fault. The solver now takes at least one sample inside every airborne span, counting it against the same frame limit. Both rates detect the fault and the flip is clean at 12 Hz too. This is still a sampled check. Increasing the rate can reveal other issues.

All 451 reports at 30 Hz match the previous run. `npm test` passed 217/217, `npm run test:browser` passed 20/20. The script is 97,525 bytes, 39,279 gzip.

Next finish the cartwheel. The timing trial cleared the last 15 Hz warning, but one palm still comes 10.5 mm off the floor during the turn.

## 12 December · A clean catalog

The cartwheel now crosses from one foot onto one hand, both hands, the opposite hand and the other foot. A slight elbow bend cleared the 10.5 mm lift and a softer knee removed a snap at 120 Hz. Both palms, wrists and each supporting shoe remain within 1 mm during contact at 15, 30, 60 and 120 Hz. I watched it against main in both looks. The five primary poses and the original watch-only caution stay. Only this one of the 435 imports changed.

`npm test` passed 218/218. It now fails on a diagnostic from an imported move at 15 or 30 Hz, including a warning. The separate custom-move test already rejects warnings. `node cli/audit.mjs --strict --details` printed **451 moves, 451 clean. 0 errors on 0 moves, 0 warnings on 0 moves.** I also ran a rate sweep. All 451 passed at 15 Hz (31,617 frames), 30 Hz (62,729 frames) and 60 Hz (124,998 frames) without warnings. This checks the figure's mechanics. It cannot certify form or instruction.

Next fix the little grid that ends before the cartwheel lands. Extend it for long travel without changing the floor on ordinary exercises. Bound the drawing cost for very large positions. Then work on browsing and inspecting the moves.

## 12 December · A longer floor when needed

The cartwheel spans 5.3 metres. The previous grid ended in the middle of the approach. It now covers the full distance, anchored in one place, with a bound on line count for unusually long paths. I watched the new version against main in both looks. A first change reordered the grid lines and affected 2,159 reference images. I kept the original order at the crossings. Of 2,706 comparisons in Chromium against the last build, only the six cartwheel frames now differ. `npm run test:browser` passed 21/21, including the grid on a 200 m test path. The script is 97,756 bytes, 39,411 gzip.

Next the offline demo. The old search prompt says 438, and a bare ID can highlight both versions of bird dog or glute bridge. Keep direct links and give each variant its own address. Opening a local move must treat it as data, preserve the last working preview on a bad file and never send it over the network. Test literal markup, invalid joints, reduced motion and a narrow screen.

## 12 December · A move library on disk

The offline demo now searches all 451 moves, prioritises exact matches and gives each variant a link. Drag to turn a figure or use the keyboard slider. The link keeps the selected look, palette, angle and camera. Each pose and intermediate waypoint has a jump button. Open a file or drop it on the page to inspect it. Timed findings pause playback at the reported point, malformed data leaves the previous move in place and the watch-only cues appear above the player. A Desk Break exercise saved from the library carries its attribution and full notice.

The test opened literal HTML as text, jumped to a fault and a waypoint, tried a bad contact, reloaded a spun figure at the same pixels and round-tripped a saved cartwheel. Chromium recorded no unexpected layout shifts, overflow or external requests at widths 320, 360, 620, 880, 1280 and 2560 (both 1080 and 1440 tall). Headless Firefox also loaded and searched offline at 360 and 1280. `npm run typecheck` passed including the new attribution type, `npm test` passed 218/218 and `npm run test:browser` passed 24/24.

Next make both look comparisons offline and connect the examples to the same player. Check that the samples represent the same pose, palette and camera on both figures and avoid running an invisible gallery of animations.

## 12 December · Both galleries work offline

Figures shows eight pairs. Each pair can use both current defaults or a shared palette. Palettes compares all eight colourways, with filters for light, dark or defaults. On a phone the first view shows the same exercise on both figures so the colours can be compared side by side. Four poses are still available. Both pages start with stills. Playback uses one shared clock, skips offscreen rows and stops when the tab is hidden. Pause preserves the current frame. The key poses button returns to the stills. Each image links to the matching exercise, look, palette and camera in the library.

`npm run test:browser` passed 26/26, including the highlight toggle, both sides of the pause and reset, filtering the mobile grid and following links to both featured exercises. The two pages showed no unexpected layout shifts, overflow or external requests at 320, 360, 620, 880, 1280 and both 2560 sizes. All four pages also loaded offline in Firefox at 1280 and 360.

Next check the gallery exercises and the other library variants against their written cues. Seated cat-cow promises hands on the knees. Both happy baby variants describe holding the legs. A clean motion check cannot tell whether those grips actually meet. I will measure them and watch the results. Before further catalog work, test a small CLI improvement to expose these distances and the time they peak across a move, keeping the browser script unchanged.

## 12 December · Measure the grip

`node cli/check-move.mjs seated-cat-cow --no-sheet --track palmL,kneeL` found a 17.01 to 23.78 cm gap on a passing move. One name tracks a joint or surface marker in the world. Two names track the first point relative to the second. Three track from the nearest point on a segment. Each extreme comes with a timestamp. The same measurements are available from `trackPoint` in `posable/author`. The single-move command now takes `--strict` to fail on warnings too.

`npm run typecheck` passed including the new Node examples and 451 moves. `npm test` passed 222/222, including a known path, a moving reference, a segment with coincident ends, invalid points and the JSON and exit status of the CLI. The classic script is unchanged.

Next bring the palms onto the knees in the seated bends. A target at the joint centre would bury a hand in the thigh. Check the direction of the offset and watch the contact through the whole loop.

## 12 December · Cat-cow at a chair or standing

On both seated versions the palms now stay within 2.5 mm of their starting point, 7 to 7.5 cm above each knee centre. The standing version places them on the thighs about 10 cm up the leg from the knee. Each bend turns the gaze and changes the spine curve, with both shoes still. I watched all three beside main in both looks. The gallery uses the focus from the seated move itself.

Only these three of the 435 imports changed. `npm test` passed 224/224, including the grips, feet and head paths at 15, 30 and 60 Hz. Both gallery browser tests passed.

Next line up the knees and toes in the shallower squats. A partly sideways camera can hide a narrow stance or a heel moving under the figure. Check actual spacing on the floor, then the view from the side.

## 12 December · Six squats

The mini squat now starts with the arms forward and ankles 38.4 cm apart, close to the figure's 41 cm shoulder span. It used to stand at 18 cm. The sit-back version drops 29 cm, the small one about 10 cm. The split squat keeps its front shoe and back toe down throughout the dip. The yoga chair pose has a narrower stance. Its twist keeps the knees still and the palms within 1 mm, down from a gap of 38–40 cm. The gallery no longer needs its own muscle highlights.

The six passes preserve the pose counts, beats and holds. I watched them against main in both looks, then adjusted the camera for the turns and brought the weight a little forward in the deeper squat. The other 429 imports are unchanged. `npm test` passed 227/227. Both gallery tests passed.

Next compare the remaining supine exercises. Look for an actual grip, low back contact, an obvious hand path and a straight bridge. Keep the two happy baby variants distinct by showing one holding the shins, the other the feet.

## 12 December · Grips on the mat

Happy baby now holds the shins, with the palm marker 6.5 cm from the axis of the lower leg on both sides through the rock. The yoga version still holds the outside of each shoe. Both heads stay within 1.1 mm of the floor. In the hamstring stretch the palms come around the back of the raised thigh from opposite sides, 7.8 cm from its axis. They settle onto the mat between sides. No solver wrist correction is needed.

I watched all three against main in both looks, including the final return to rest. The other 432 imported records are unchanged. `npm test` passed 229/229, including head height, the shin grips, the raised leg and the two-second holds.

Next the arm sweeps. The lying snow angel asks for hands on the floor, but the original hands stay 10.8 cm above it. A straight interpolation of the arm angles may cut through the mat at shoulder height. Try a sweep about the floor normal and test every sample, including when both arms form a T.

## 12 December · The rest of the mat work

The snow angel now sweeps both hands and elbows within 1 mm of the floor from one end of the arc to the other. The full stretch reaches overhead with heels down as the toes point. In dead bug the accent follows the active arm and opposite leg. The lying reach keeps both feet down. The curl leads with the chin. In bridge pose the shoulders now move under a millimetre instead of 35 cm, and the chest lowers before the pelvis. All six retain their pose counts. The longer reaches and the return from the bridge get more time.

I watched all six in both looks against main. After two camera trials the far arm in dead bug extends visibly past the head. All 46 floor-lying records have now had individual attention. `npm test` passed 234/234, including the trajectories and the bridge alignment. Only the six named records changed in the import.

Next make the drop-in example runnable without any missing variables. Then make it possible to take only the selected move or small set of moves to another static page. Local move text must remain pure data even if it contains a closing script tag, quotes or an HTML fragment. Test that boundary on disk and preserve third-party notices.

## 12 December · A complete example in two tags

The element reads an ID from the local moves catalog or a JSON object from the move attribute. It waits until the document is ready for a late catalog, resolves duplicate IDs the same way as the timer, and clears both the old canvas and controls if a selection fails. Turn and playback speed can be set in markup too. Existing property assignments still work.

I ran the two examples straight from the README in offline Chromium, then tried both script orders, both bird dogs, angle changes, bad JSON, an HTML fragment and a replacement on reconnect. `npm run typecheck` passed, `npm test` passed 234/234 and `npm run test:browser` passed 29/29.

Next export small selections as a script or complete offline page. The notice in the repo also covers the joint layout. Include a scoped third-party notice in the standalone script so it travels with the player, with no choice of project licence implied. Check script and HTML escaping, including a literal __proto__ field and local filenames. Keep export writes away from source files.

## 12 December · A routine to take away

`node cli/pack.mjs` takes IDs and local move files in order, validates them, then writes a player with just those moves, a data-only script, or a single HTML file with controls, notes and cues. A three-move HTML trial was 111,018 bytes. Checker errors stop the write and strict mode also stops on warnings. Existing outputs are protected unless explicitly replaced. A single classic player is now 100,434 bytes raw and 40,691 gzip, including the third-party notice for Desk Break’s joint layout. Posable’s own licence remains open.

Seven packing and bundle tests and two offline browser tests passed. The two bird dogs can coexist. A filename containing an apostrophe worked. Closing tags, angle brackets in IDs, an HTML comment and a literal __proto__ field stayed data. The three-move page had no external requests, layout shifts or overflow across five sizes from 320 to 1,280 px. The shared laptop was running Godot through several test windows. One waiting shell ended before its test started. I retried with the same gate and a shorter sleep between checks.

Next bring the same export to the move library. There is a risk in copying a script from disk without a server. Try opting in to a copy of the exact running wrapper via its own script tag, check the bytes against dist and verify the resulting file offline in Chromium and Firefox. Nothing in a move should be interpreted as markup or executable code. Keep the download tools separate from normal embeds.

## 12 December · One exercise, ready to use

The library now saves a self-contained HTML page, a 1600 × 1200 PNG of the current pose, or a copyable snippet with the selected figure, palette, angle and speed. It can save the companion script from disk without a fetch. Only the library opts in to receiving the source of the classic script’s outer function. The page template is shared with the packer. The demo-only helper is 3,396 bytes. The player itself is 100,669 bytes raw, 40,805 gzip. Speed now survives a reload, and resetting the angle takes precedence over an old link.

I checked the saved script byte for byte in Chromium and Firefox, including the third-party notice. In Firefox I reopened a 104,690-byte HTML file offline, checked custom bird dog in round, sandstone and a 22° turn and started playback. In Chromium the decoded PNG was pixel-identical to the selected frame at export size. Offline tests cover denied clipboard access and pasted HTML inside labels. Seven widths and heights, from 320 × 640 to 2560 × 1440, had no shifts, overflow or external requests. `npm test` passed 237/237 and `npm run test:browser` passed 33/33.

Next compare paired seated and standing upper-body moves against their written cues. Several passes were already mechanically clean on main but missed the instructed holds or grip. Check where both hands land and avoid the furniture when reaching behind the back.

## 12 December · Shoulder holds and a visible clasp

The seated and standing shoulder-blade squeezes now hold for the cued three seconds, up from 1.5. The forearms stay level. Both W squeezes begin with the elbows at shoulder height, then pull down and back for a one-second hold. I turned the camera for the chest openers. First the hands meet, then they travel another 13 cm back together. The seated version has a backless support and clears the seat throughout.

I watched all six against main in both looks. The first clasp draft started with the hands already together. I added the approach and tested for a gap under 5 mm from joining to release. `npm test` passed 240/240, and the other 429 imported moves are unchanged.

Next check the opposite shoulder and elbow stretches. An arm crossing the chest can intersect the other arm even while both clear the torso. Test both sides and inspect the whole approach.

## 12 December · Reaching the other shoulder

The standing self-hug originally stopped about 45 cm from the opposite shoulder and the seated one 17 cm short. Both hands now get within 8 cm of the opposite shoulder joint before the spine rounds. The forearms cross at different heights. The other two cross-body stretches show the supporting palm pressing the upper arm just above the elbow on both sides.

I watched the four changes against main in both looks, including the approach, adjusted the camera and checked again. The new tests measure the grip, elbow heights and angle of the straight arm. `npm test` passed 242/242. The other 431 imported moves were unchanged.

A trial check for limbs passing through each other also found a cluster of crossed-arm hinges, twists and swings, plus three leg exercises. Next check those paths, then turn the measurement into a warning. A tight, deliberate grip can look like a collision to a coarse test, so keep the threshold well inside the surfaces and verify it against the full library.

## 12 December · Twists and swings without crossed bones

Two twists, two hip hinges and a seated lean now keep the palms on opposite upper arms, with one forearm clearly above the other. The twists leave the hips and feet still. The standing hinge sends the hips back 15 cm and the seated lean holds for the full three seconds. Open-close swings alternate the top arm. The wood chop now shows both diagonals and a slower return, with the palms together from above the head to within 13 cm of the opposite knee.

I watched all seven against main in both looks. The first folded pose looked too high in profile, so I lowered both elbows and watched again. The first chop draft pushed one hand away from the torso. I changed the reach and knee bend, then measured less than 1 mm between the palms over the entire cycle. The new trajectories were clean at 15, 30 and 60 Hz. `npm test` passed 246/246. The other 428 imports stayed unchanged.

Next separate the legs in the seated figure four, the side stretch and the standing pelvic tilt. Check the path over the other leg, the support foot and the direction of the tilt.

## 12 December · A path around the standing leg

The seated figure four sets the foot down before switching legs. The ankle lifts above the other thigh before it crosses. Both palms brace on the seat and the supporting foot stays flat. The standing side stretch shifts weight, steps behind and reaches over on each side. The pelvic tilt now has two separate footprints and a 29° pelvic rotation under steady shoulders, with the palms staying on the hips.

I watched all three against main in both looks. I also compared five angles. With both legs highlighted, the side change was hard to follow, so I moved the colour to the active leg and watched again. The minimum measured distance from the middle of the moving shoe to the other thigh in the seated move went from about 4 cm on my first path to just over 10 cm. All three passed at 15, 30 and 60 Hz. `npm test` passed 249/249. The pelvic tilt remains subtle at thumbnail size.

Next check the four remaining overlapping pairs of hands, including the two dance poses that should have different arm heights. The two one-shot mouse drops use an old prop field that the player ignores. Keep it available for a later pass on handheld objects.

## 12 December · One hand at a time

The Macarena now sends one arm forward at a time, then to the opposite shoulders, behind the head and down to the hips, with a sway at the end. The cabbage patch traces one flat circle every two beats with two separate fists. The wide stance bounce folds the arms and nods as the knees bend. The two mouse drops show the fingers opening, then the arms folding and the head looking up or away. The mouse itself still needs drawing.

I watched all five against main in both looks. The first angle hid the opening hand over the shirt, so I turned it to show the silhouette and checked again. The release in the dance version now falls on a beat. All five checked clean at 15, 30 and 60 Hz. `npm test` passed 253/253. A repeat of the experimental distance scan found no centre lines passing through each other at 30 Hz.

Next add the crossing warning and a way to measure the gap between two segments. The risk is a false alarm on a deliberate touch. Compare synthetic failures and restored old poses with the full catalog, including prayer hands, crossed legs and both new families of grips.

## 12 December · Crossing checks between key poses

The checker now reports the deepest overlap of the two arms and of the two legs, including palms and shoes. The new `trackGap` helper and four-point `--track` option measure the distance between two line segments. I compared the distance calculation against an independent search over 8,000 pairs, including degenerate and nearly parallel lines. Maximum disagreement was below 0.00000002 m.

Two clear poses that swap the forearms now trigger a warning halfway through. A guide pose keeps them apart. The check also caught a narrow-stance pivot test where both toes stayed put but the heels changed sides. I kept that failure and tested a wider stance in the same turn. `npm test` passed 260/260 and `npm run test:browser` passed 33/33. All 451 moves checked clean at 15, 30 and 60 Hz.

At 120 Hz there were still no crossings or errors, but the existing jump checks gave 22 warnings on 21 moves. All pointed to knees. Next trace those jumps. Changing contact handling risks moving the planted feet or changing unrelated exercises. Compare against this commit, measure the foot paths and keep the warning thresholds intact.

## 12 December · Before changing the generated files

While the machine is reserved for timings, prepare the importer to keep joint triples and short contact lists on one line. This touches all 11 category files. The risk is accidentally changing a number, a caption or a pose. Check the parsed objects against the previous commit, compare the packed catalog byte for byte and repeat the import into an empty directory.

## 12 December · Shorter move files

The generated files now occupy 41,929 lines instead of 131,080. I compared the parsed input and output for every category. All 435 moves stayed identical, as did the packed browser catalog. A second import matched byte for byte. The new test exercises an exponent, quotes and escapes in labels. `npm test` passed 261/261.

The 120 Hz trace has also come back. In the march, the automatic foot plant lowers the pelvis 5 mm and pushes a near-straight knee forward about 4 cm in one frame. Some lateral steps do the reverse on release. Next smooth that automatic correction across the approach to the floor.

## 12 December · Timing risk to measure next

A uniform bake can miss a contact that lasts for one pose, or a guide that falls between two frames. Before adding hand-held items, measure how often this happens and try keeping exact pose, hold and waypoint times, as the solver already does for flights. The risk is exposing new contact jumps or changing the stretches the timer relies on. Prototype it in scratch, check all rates and compare the timer before adopting it.

The all-move renderer currently prints frozen looks but exits successfully. Next give authors a way to enforce a moving image in both looks. The encoder currently writes directly to the destination. An interrupted or failed encode risks destroying a good old video. Check that an unsuccessful replacement leaves the old bytes intact.

## 12 December · Landing and releasing a foot

The automatic leg solver now eases the bend over the last few centimetres of a step. As a toe slows just above the floor it settles before the horizontal lock. The first version exposed a 120 Hz jump in the reverse toe tap. A regression test covers the tap, a march and a side step. The 120 Hz peak velocity change fell from 5.31 to 0.63 m/s for the march and 5.41 to 0.32 for the side step. All thresholds are unchanged.

`npm test` passed 262/262. Of the 145 entries eligible for automatic steps, 50 trajectories changed at 30 and 120 Hz. None was a timer move. In partially released automatic plants the largest ankle difference was under 8 mm. The only remaining finding on these 145 was the jump in the one-shot sleepy nod at 120 Hz. I watched the tap, march and step jack in both looks against the previous solver. The leg behind is hard to see from the original front angle. Give these moves a distinct weight shift and camera in a later pass.

Next verify the strict playback check and the failed-encode case. Then fix the remaining jump, which starts from a mismatched planted pose, and measure the timing changes.

## 12 December · A playback check for agents

`node cli/render.mjs toe-raise --strict` checks both looks and writes no files. The same switch with `--all` makes a frozen look fail the run. The encoder now writes alongside the target and only replaces it after the last frame succeeds. Static holds can still be recorded normally.

All five renderer tests passed. A still pose exited 1 with one distinct thumbnail per look and toe raise exited 0. A simulated encoder that wrote a partial file and exited 9 left the previous video and no temporary files. The real encode produced a silent eight-frame cycle. Next check the two one-shot and celebration jumps against the recordings, then take on the off-frame contacts.

## 12 December · Startle and celebration

The sleepy one-shot was still jumping from the planted solution straight to a different authored leg angle. It now nods forward, dips, springs up with open hands and lands on the same toes. The celebration has a V throughout, a dip, a short flight, a soft landing and then the two-sided sway. Both use a gravity arc between takeoff and landing.

I watched both against main with both new figures and replayed the startle at closer time intervals. The toe anchors stayed within 1 mm whenever the figure was on the ground. Both checked clean at 15, 30, 60 and 120 Hz. `npm test` passed 264/264. The other 433 imported moves did not change.

The preliminary timing comparison found 705 pose, hold or waypoint times between baked samples, and 58 differences in declared contacts over 17 moves at 30 Hz. The exact-time prototype had zero diagnostics. The largest change at a timer key was 1.01 mm. Next check the exact-time bake, subframe contact changes and timer integration.

## 12 December · Arm path risk

Although the exact-time schedule passed all four catalog scans, an older synthetic swing and seated twist failed their cross-rate test. The arm solver samples an obstacle every few frames. Moving even one sample can send the hand around the other side. The previous solver also disagreed by up to 53 cm between 24 and 30 Hz on the twist. Try a common time reference for these corrections and keep the original 4 cm limit. Avoid carrying an adjustment into a braced hand, changing the usual playback unnecessarily or hiding a collision between reference samples.

## 12 December · Exact poses and steady wrists

The solver now includes every pose, hold boundary and waypoint and spaces the intervening samples evenly within each span. A seek between frames only reports the contacts held across that interval. A 25 ms one-shot still visits its middle pose. For a crowded arm path, corrections now start with the regular playback clock and get a second pass at the requested rate. Planted hands and the frame cap take priority.

Across 451 moves I checked all 2,988 marked times including 491 holds and 984 waypoints. None fell between frames and every label and declared contact matched. On the synthetic swing and twist, the largest wrist discrepancies against 30 Hz fell from 144 and 529 mm to 13 and 5 mm across 15, 24, 45, 60, 90 and 120 Hz. Both tests retain the 40 mm limit. All 451 moves had zero errors and zero warnings at 15, 30, 60 and 120 Hz (32,552, 64,307, 128,151 and 255,750 frames). `npm test` passed 267/267. The first combined run ended with a termination signal during the browser tests. The standalone `npm run test:browser` passed 35/35.

Next recheck both timer configurations. Before adding handheld equipment, separate the authored timeline and two-bone reach calculation from the solver. Moving the code risks a change at the loop seam or a duplicated hold. Compare hashes of every solved frame, timed sample and diagnostic before and after the extraction.

## 12 December · A smaller solver

I ran the stretching page's own vendor command on clean commit `368ee1c` in the scratch copy. All three timer runs matched at 1,596 samples across the original 20 moves. The optional six mappings also matched at all 1,890 samples. Each set covered narrow Round, wide Blocky and narrow Round with reduced motion.

The new timeline module owns authored poses, waypoints, holds and interpolation. The closed-form reach calculation has its own module. The solver still exports the same names. The hashes matched on all 451 moves, covering every complete baked frame, all 2,988 marked times, 16 extra seeks per move and the entire checker report. `npm test` passed 267/267.

Next finish four gestures. A facepalm that covered both eyes hid the head shake on the round figure. Keep one eye in view and check that all the fingers clear the head.

## 12 December · Hands meeting a target

I watched both looks against main for the facepalm, peekaboo, sneeze and mosquito clap. The head now drops into a stationary palm and can turn visibly. Open fingers cover the eyes and clear the head. The sneeze first leans back, then moves the head forward by half a metre. The clap goes from over a metre apart to within 4 mm before the figure peers into the gap. A test caught the face pulling too far off the hand during a turn. I kept its pitch steady and watched the revised shake.

Four moves changed. All four passed at 15, 30, 60 and 120 Hz, with 19/19 gesture tests and 272/272 total Node tests passing.

Next add handheld objects for exercises with weights, a band or a ball. The existing drop gestures have hand and floor coordinates but nothing is drawn there. The risks are a weight sliding out of the grip, an object cutting through the body or leaving the frame and extra cost on pages that don't use equipment. Use the solved wrist, share geometry between both looks and the checker, check arbitrary seeks and isolate the new behaviour behind a move option.

## 12 December · Equipment follows the solved hand

A move can use one or two dumbbells, a resistance band, a ball or a computer mouse. The solved frame exposes each object, and an author can track its centre or the ends of the band. A release to a world position follows a gravity arc. A single position stays put. Custom looks can use the same positions and orientations. The weight has no effect on the figure's balance. The band is straight and the collision checks use approximate volumes.

The checker spots missed two-hand grips, body or plate overlaps and equipment passing through a wall or the ground. I watched the curl, band pull, ball squat and both one-shot drops in both looks. The first version drew a handle over some fingers. I split the visible part at the grip, added end caps and watched the three exercises again. The band now contrasts with the arms.

`npm test` passed 279/279. Eight focused tests including Chromium passed on the revised rendering. They cover pixels at the expected positions in both looks and the hand close-up, a sparse toss, intervening seeks, landing, mirroring, input errors and physical faults. Frame and report hashes, including 3,004 marked times, matched exactly for all 451 moves with no equipment selected. The script is 109,949 bytes raw and 44,646 gzip.

Next add checked examples to the library, including one hand braced against a chair while the other lifts a dumbbell. Turn on the two existing mouse props without touching the timer's moves.

## 12 December · Five exercises with equipment

The new Strength section has a hammer curl, a supported row, a seated press, a band pull-apart and a ball squat. Search also matches equipment and supports. The two existing mouse drops use their original release coordinates. The only imported data changes were on those two moves.

I watched all five motions in both looks. I adjusted the row until the viewer can see both the moving weight and the chair hand, then watched the row and press again. The tests measure the grip, elbow path, press height, band span, palm on the rail, planted feet and landing. The 16 strength and dance tests, four browser library tests and all 286 Node tests passed. All 456 moves were clean at 15, 30, 60 and 120 Hz, including 65,041 frames at 30 Hz.

Next check the unchanged timer and refine three more knee hugs. A hand can miss the leg while still passing mechanical checks, so measure each palm against the upper shin. Check that the standing figure shifts weight onto the foot that stays down.

## 12 December · Two standing grips and a chair grip

I watched both new looks alongside main. In the chair hug, the right palm used to stay at least 31 cm from the axis of the lifted left shin. Both palms now hold it about 8 cm from the axis. The alternating standing hug shifts weight to the planted shoe and follows its three-second cue. The one-sided hip stretch still uses its two-second hold. No automatic arm correction was needed. All three moves passed at 15, 30, 60 and 120 Hz, and the 287 Node tests passed.

I ran the timer's unmodified vendor script from a scratch copy at `ae5396a`. With its original 20 moves there were 1,596 successful draws across both looks and reduced motion, no clock differences and no failures. A separate copy with the six optional data mappings covered 29 of 29 exercises with 26 moves and 1,890 successful draws.

Next look at chair exercises where the heel should touch down or the foot should trace a circle. Check each contact across the transition, since a locked heel can turn a tap into a slide.

## 12 December · Four ways to extend a seated leg

The knee extension and straight-leg raise now hold for the two seconds in their cues. The raise starts with the heel on the floor, lifts it 17 cm with the knee still long and lowers slowly. The alternating taps move a heel 29 cm forward, land on it and return. In the hamstring stretch the hands rest on the thighs and the heel stays still through the fold. A first pass put too much bend in the wrists by leaving both hands behind on the seat. I changed the hand targets and watched all four moves alongside main, including revised taps from a higher angle.

The importer changed exactly those four entries. They passed at 15, 30, 60 and 120 Hz. All four new movement tests and all 291 Node tests passed.

Next compare opening the knees with stepping the whole foot out. Make the seated pedal loop follow opposing circles and check which surfaces carry the hands and back.

## 12 December · Check the index too

I spotted four updated chair views left out of the previous commit's generated index. The exercises and demo already used the right view. The checked-in index now agrees. A test compares the name, category, view, seated flag, file and pose count of every imported exercise with its index entry and checks all counts. Both corpus tests passed. A fresh import into scratch was byte-for-byte identical to the whole imported directory.

Next finish the seated leg circles and side movements.

## 12 December · Pedals and side movements

I watched four more chair exercises in both looks against main. The seated pedal now traces circles with the hands on the seat, the upper back at the backrest and the ankles half a turn apart. I compared three camera angles to keep the feet distinct. The radii stayed between 10.6 and 10.9 cm through the loop. Each sole clears the floor by at least 2 cm.

Opening the knees leaves both feet flat. The sideways tap lifts one shoe. Chair jacks lift both shoes and land with arms overhead. All four passed at 15, 30, 60 and 120 Hz. The eight leg tests and all 296 Node tests passed.

Next work on marches, knee pulls and crunches. Check the hands behind the head, which knee rises toward which elbow and whether the support foot stays put.

## 12 December · Four crunches

The original standing cross crunch kept the opposite elbow and knee centres 72 cm apart at the lifted pose. Now they come within 11 cm. The standing bicycle and smaller seated twist come within 20 cm, and the side crunch brings the same-side elbow within 14 cm. The palms stay around the back of the head, the other elbow stays open and the planted shoe stays still.

I watched both looks against main, compared front and side views, then watched the three revised camera choices. All four passed at 15 through 120 Hz, with 297/297 Node tests. The test checks the approximate balance point over the loaded foot at the standing holds. It does not model human stability.

Next review the marches and knee pulls. Check that the feet alternate through a flat-footed step and that the hands work with the opposite leg.

## 12 December · A colour mismatch during march review

The high-knee march showed a bright fist on a dark forearm when the camera looked from the other side. The hand renderer assumes a fixed side and blends the accent only part way. Before the next motion review, match the full-body palm and fingers to the hand colour in each look. The risks are losing finger contrast in the close-up and changing an existing timer move. Preserve close-up shading and compare old and new rendered frames of the timer.

## 12 December · Match the wrist on either side

A new Chromium test sampled a red palm on a green forearm before the fix. All 16 combinations of side, focus, camera direction and look now match. The hand close-up keeps its lighter palms. I compared 2,736 rendered frames against the previous commit. Only 14 exercises with detailed hands changed. Samples from all 20 stretching moves matched, as did the tendon glide close-up in both looks. I watched both looks on the band pull, hammer curl and fist pump. The wrists now continue the highlighted arm right up to the grip.

All 38 browser and 297 Node tests passed. The script is now 109,955 bytes, 44,655 gzip. Next finish the marches, where the feet, arm swings and turning torso need to agree.

## 12 December · Six marches

I watched the marching, walking and climbing loops in both looks alongside main. Now both soles come down between lifts. The support leg takes the weight while the other knee rises. The three basic marches have progressively higher steps. The twist turns toward the knee, the climber leads with the right knee as before and the power walk presses both fists overhead. I watched the climber again after restoring the starting side.

The new tests check foot heights, the approximate balance point at each lift, arm direction and knee height. All 300 Node tests passed. The six moves had no findings at 15, 30, 60 or 120 Hz.

Next check the seated march and the knee lifts with hands at the waist or pulling down from overhead.

## 12 December · Four knee lifts

I watched the standing and seated lifts next to main in both looks. The standing raise pauses at hip height with hands on the waist. The seated march swings the opposite arm. The two pull-downs bring both palms from overhead to just above the raised knee. The tests now measure those targets and the supporting foot throughout each turn.

Only those four imported moves changed. All seven cardio tests and all 303 Node tests passed. No findings at 15, 30, 60 or 120 Hz on the four moves.

Next inspect the wrist stretches. A forearm can turn while a mitten still looks stationary. Check that the palms turn the right way, the other hand actually meets the fingers and the close-up shows the action.

## 12 December · Overlapping palms

A wrist-stretch preview exposed a renderer bug. The hand close-up draws the right hand last whatever its depth. Reversing the grip shows the pressing hand behind the fingers. Before adapting the moves, reproduce this with two aligned palms and switch the nearer hand. Changing depth order risks flicker on the thumb or changing unrelated poses. Compare both looks, close-ups, equipment grips and the timer against the previous player.

## 12 December · Both hands can lead

The two-palm test reproduced the bug with the left palm 6 cm nearer the camera yet hidden by the right one. It now passes with either palm in front, in both looks, close up and with the body in view. Individual fingers and the forearm can lie on different sides of another hand. Their order follows the camera.

I compared 2,736 rendered frames against bdc6931. Only 47 frames on 12 exercises with detailed hands changed. Neither the 20 timer moves nor the sampled tendon glides changed. I compared neighbouring frames at 24 fps on those 12 exercises, then watched the two looks next to the previous player on the hammer curl, band pull, ball squat, facepalm, peekaboo and disco point. I saw no new jumps or detached weights. All 303 Node and 39 browser tests passed.

Next choose the clearest angle for each of the wrist grips. The preview also showed the wrong arm briefly highlighted on the second side. Check focus across the whole turn.

## 12 December · Four wrist and forearm exercises

On main, the assisting palms finished 20 and 29 cm from a point 11.6 cm along the other hand. They now touch the upright fingers on the flexor stretches and press on the back of the hand on the extensor stretch. I watched both directions in both looks against main. I tried front and over-the-shoulder views and kept the chair and elbow visible on the seated stretch. Forearm rotation now turns the palms from up to down with elbows and wrists in place.

The hold tests measure the assisting palm relative to the tilted surface. The first test compared absolute depths instead, which gave the wrong answer for a raised hand. The highlighted side stays fixed throughout the approach, including the intermediate pose. All 305 Node tests passed. The four moves had zero findings at 15 through 120 Hz.

Next fix the same brief change of highlight I found on other moves. I counted eight candidates where an intermediate pose inherits a different highlight from the one on both sides. Check each against the movement before changing the data.

## 12 December · Keep the moving side in colour

The wrist fix prompted a scan of all intermediate poses. I watched changes on six moves against the previous player. The knee lifts and pulls keep the working leg in colour, the cross tap shows the reaching arm, the twist keeps the torso highlighted and the Macarena shows the hand actually in motion. I left two neutral turns alone. The reverse lunge and the extended side angle each return to a centred stance before changing sides. I documented the focus default in the authoring guide.

Two new tests failed on the previous moves. The targeted 19 tests and all 307 Node tests passed on the updated moves. No findings at four bake rates. Only the six named records changed in the imported data.

Next measure the unreviewed upright moves for two common visual problems, feet sliding across the floor and a supporting foot too far from the weight. Use video to tell a deliberate slide or quick step from a defect.

## 12 December · Measure undeclared steps before changing them

I watched the six examples with long floor travel or a large gap between the balance point and the grounded shoe. The toe tap slides through its return and the sideways shuffle never travels along the floor as a person would. A slide can also be the exercise, as on the moonwalk. A large balance gap can be intentional during a quick step, a jump or a hand-supported stretch.

Next add optional foot measurements to the checker and audit. Keep them out of the pass criteria. I plan to share the two-dimensional hull calculation between silhouettes and the footprint. A change to the order of its points could affect outlines. Check rendered pixels across both looks against this commit, and keep the measurement code out of the player.

## 12 December · Optional footwork report

The checker can now measure both shoes even when no contact is declared. `--footwork` gives peak lift and travel in one continuous brush with the floor, along with a timestamp for the largest gap between the balance point and the area under the shoes. It ignores other supports and momentum. The strict check stays separate. The audit’s top ten include deliberate heel slides and the moonwalk, alongside the 101 cm I measured on the reverse toe tap.

I tried both CLI commands, including a strict moonwalk. The new tests cover pivots, a step through the air, a round trip, one planted shoe and no support. `npm run typecheck` checked browser, Node and 456 moves. All 311 Node and 39 browser tests passed. A comparison with 209de6c matched all 2,736 rendered samples. The helper is an authoring export only. The classic script is still 109,943 bytes (44,624 gzip).

Next fix the short taps and jacks first, checking travel after each change. Then look at heel kicks, moving steps, the low shuffle, the grapevine and the pyramid fold.

## 12 December · Six taps, jacks and lifts

I watched the toe taps, step jack, half jack and side leg raise beside main, with both looks. The moving foot now comes off the floor before a tap. At the end of the step the toes land on their own, the jack lands flat and the side leg stays raised. I turned the two views of the back step until I could see both heels. The step jack first had too abrupt an arm swing at 15 Hz. Easing that swing brought it through the check.

The reverse tap's longest slide went from 101 cm to 0.51 cm at 30 Hz, with 6.40 cm clearance. Ten targeted tests and all 313 Node tests passed. Only six imported records changed and all six checked cleanly at 15, 30, 60 and 120 Hz.

Next reduce the risk of editing the outward path while forgetting its return. I found 125 returns that simply repeat the intermediates in reverse order. A mistake converting those references would affect up to 104 exercises. Compare each expanded sequence and then require byte-identical regenerated moves and demo data before keeping the change.

## 12 December · One path to maintain for an out-and-back motion

The local importer now understands `"via": {"reverse": 0}` inside a replacement sequence. This retraces the earlier waypoints without copying either endpoint or its timing. The authoring guide and tests cover composition with mirrors, independent edits and invalid references. No new syntax reaches the player.

Converted 125 paths in 104 moves, removing 262 repeated poses and 3,684 lines. I compared the complete expanded JSON for each, reimported all 435 originals and rebuilt. Git saw no changes to any generated move, index, script or type. All nine importer tests and 315 Node tests passed.

Next watch heel kicks and the standing hamstring curl and measure floor travel through the handover between feet.

## 12 December · Three ways to bring a heel back

Watched heel kicks, the walking version and the sideways curl beside main with both looks. The first keeps hands at the waist, the second swings the arms and the last pulls both elbows behind the body. An early attempt dragged the toes across the ground before lifting. I added a short lift and a clean landing, then turned the view so I could see the heel behind the standing leg.

At 30 Hz the longest floor travel now rounds to zero on the two kicks and 0.6 cm on the curl. All 12 targeted and 317 Node tests passed. The three changed exercises had zero findings at 15, 30, 60 and 120 Hz.

Next make the method used to place feet available to other authors. Computing hip height and aiming each knee by hand is repetitive. Keep it separate from the player, test against the actual solver and put it to work on the travelling steps.

## 12 December · Author a stance from footprints

`placeFeet` in `posable/author` accepts two footprints, optional raised or tilted shoes, a hip position and a knee bend. It chooses the hip height, aims both legs and puts ordinary angles and contacts in the pose. It shares the geometry of `aimLimb`, now in a separate module. The guide and a test walk through a side tap. No change to the player or data scripts.

The type check covered browser, Node and all 456 moves. All 13 reach and stance tests and all 322 Node tests passed. I tried 500 more stances with varied positions, rotations, lifts and bends. All 1,000 targets landed within 0.02 mm. Eight of these generated poses exceeded the ankle limit. A reachable target can still be a bad pose, so the guide calls for solving and checking afterwards.

Next fix the two step-and-clap motions, two-step and side-step arm swing. Then watch the grapevine and shuffle. I will preserve the named beats and the imported dance tempos.

## 12 December · Four side steps

The new footprint helper supplied the legs for both step-and-clap motions, the dance two-step and the wide step with an arm swing. I watched them beside main in both looks. The two claps briefly bring the palms together as the trailing toes touch. At that beat I measured a 1.5 mm gap between palm markers. The dance versions keep four beats at the original 100 and 92 beats per minute. I also ran the footprint example directly from the guide. It passed the strict check with the planted shoe stationary and 6.50 cm lift on the other.

Only those four imported moves changed. The two new tests and all 324 Node tests passed. No findings at 15, 30, 60 or 120 Hz.

Next finish the grapevine and shuffle. The first attempt crossed the legs too closely on the grapevine and moved one hand too abruptly as the shuffle changed direction.

## 12 December · A step behind and three steps each way

The grapevine now crosses the trailing foot behind the other leg, steps out again and closes the gap. A front view and a single highlighted leg show what passes behind. I watched it alongside the original, caught a double arm swing and slowed the arms to match the steps. The shuffle now takes three quick steps each way, with the knees bent, and changes direction smoothly.

At 30 Hz the shins stayed over 11 cm apart on the grapevine. The shuffle had six lifts and landings per foot and no crossover. The four travelling-step tests and all 326 Node tests passed. Only the two intended moves changed. Both checked cleanly at 15, 30, 60 and 120 Hz.

Next check the pyramid fold and standing hamstring stretch. The first calls for hands on a shin and the second on a thigh. The second previously showed one side even though the cue says to switch. Keep existing indices on the first side and check the page has no mapping to the additional poses.

## 12 December · The hands land where the cue says

The pyramid steps back, then forward, before both hands reach the shin. The standing hamstring stretch sets a heel forward, raises the toes 10.3 cm and rests the hands on the thigh. It switches sides after the original two poses. Neither the existing timer nor the optional mappings use these moves.

Watched both loops against main. The rear leg was hard to see on the first attempt so I moved the camera closer to a side view and checked again. Both palms were about 7.2 cm from the shin axis or 8.1 cm from the thigh axis. Every frame kept a shoe down. Both moves checked cleanly at 15, 30, 60 and 120 Hz. All 17 upright tests and all 328 Node tests passed.

Next check the standing bird dog and the single-leg balance, including the switch the second cue asks for. Adding that second side will lengthen the loop. Neither is mapped by the page. Preserve the existing first two poses and measure the support foot during each hold.

## 12 December · Both feet get a turn

The single-leg balance now has a chair within reach, a small lift and a change of side. The standing bird dog lifts the trailing shoe before reaching the other arm forward. The earlier preview dragged a shoe 42 cm and obscured the head. I changed the path and angle, then watched both loops again alongside main. At 30 Hz, travel during contact dropped to 5 mm or less by the footwork measure. The supporting heel and toe stayed within 1 mm of their marks. The standing bird dog now holds for the full second in the cue.

A test had assumed a chair back always implied a grip. It now checks the new arms-free case explicitly and still checks every braced hold. All 21 support and balance tests and all 329 Node tests passed. Only these two imported moves changed and they had no findings at 15, 30, 60 or 120 Hz.

Next use the same foot tracking on the skater step. Despite reaching the right places, it slides the trailing toe along the floor before it lifts.

## 12 December · A step instead of a scrape

The first skater revision passed the knee and no-hop checks but drew the trailing toe along the floor for 32 cm at 30 Hz. I narrowed the stance to 54 cm, added lift and landing poses and kept the moving leg and swinging arm highlighted until the feet met the floor. The 2.8 second loop still reaches both diagonals. Watched both looks against main before and after the highlight change.

The longest contact travel was below 1.2 cm across 15, 30, 60 and 120 Hz. Both knees stayed within 2 cm of the loaded shoe in the side-to-side direction at 30 Hz. All four swing tests and 329 Node tests passed with no new findings. Only the skater data changed.

Next compare the two heel taps and low front kicks. In particular the heel dig leaves both shoes off the floor for 20 of the sampled frames.

## 12 December · Four forward steps

Both heel taps now reach with the opposite hand as the heel lands. The dance points one finger. The heel dig closes the hand, brings the other palm up and keeps one foot down throughout the one-second loop. Both low kicks have a visible gap under the shoe and a bend at the knee. The dance swings the arms while the cardio version keeps both hands up.

I watched all four against main. The dance kick was hard to distinguish from a tap in the first pass, so I raised the shoe, moved the cameras closer to a side view and watched again. The heel taps raise the toes about 10 cm with the heel on the floor. The kicks lift the heel about 16 and 17 cm. The original loop lengths and key order are intact. The four checks were clean at all four rates. The 14 cardio tests and all 331 Node tests passed.

Next check the four remaining unadjusted cardio moves, including the heel roll, the toe pivot and the direction of the arm swing.

## 12 December · Quick changes of support

The shuffle alternates heel raises, quick steps stay on the balls of the feet, the cross pivots around a stationary rear toe and the upward arm swing dips before rising. Both heels and toes now have tests for when they should stay still. The shuffle and fast feet keep the original 0.7 and 0.5 second cycles.

I watched both looks against main and moved the camera to the other side of the cross to show the rear foot. The first path had abrupt hand reversals at lower bake rates. After reshaping the arc, all four moves checked cleanly at 15, 30, 60 and 120 Hz. All 16 cardio tests and all 333 Node tests passed. Only those four moves changed.

Next compare standing and seated head movements. Several hold for a different length than the cue. A straight chin tuck should travel backwards with the eyes level. Leave the existing stretching page poses intact.

## 12 December · A turn, a nod and a tuck read differently

I watched eleven seated and standing moves in both looks against main. The chin tuck was nearly invisible from the front. It now travels 6.6 cm straight back in three-quarter view with a two-second hold. The side tilts hold for three seconds. Shrugs raise both shoulders 7 cm and hold for one second without lifting the head. The levator stretch turns before the nod. For the trap stretch the palm turns down, then travels down and out on the opposite side to the head.

Five new tests check the paths, direction of gaze, hand orientation, still joints, holds and screen travel at 220 × 154. All 338 Node tests passed and the eleven moves had no findings at 15, 30, 60 or 120 Hz. The other 424 imported moves and all timer data were unchanged.

One risk I saw in the recordings is that a plain Blocky head looks almost the same from the front and at a turn. Next try clearer shading on its front plane in a scratch build. That could affect every Blocky drawing, so compare close-ups and small full-body renders against this version before adopting anything. Keep the plain head, optional faces, Round and the default selection intact.

## 12 December · A readable head turn with no face

I tried several head shapes and lighting schemes in scratch. The front plane is now wider and picks up a little more light as it turns away. The outline, choice of faces and default look stay familiar. I watched head turns, nods and shrugs against the previous version, then small full-body exercises on a dark background.

In 80 forehead and side comparisons (two turns, eight palettes and five sizes from 128 to 600 px) the front measured 18–38 RGB levels lighter on average per pixel. Before, it could be 27 levels darker in one direction. The browser test covers 32 cases at 128 and 360 px. Across 2,736 whole-frame comparisons with 13808a8, 1,347 Blocky frames changed and no Round frames changed. All 338 Node and 40 browser tests passed. The script grew by 123 bytes, 94 gzipped.

Next check how the hips move back and how the arms are held during the standing hinges. The old poses bend at the waist even when the cue calls for a straight back.

## 12 December · Four ways to hinge at the hips

The hips move back 16–22 cm as the knees soften. Both feet stay flat and the balance estimate stays inside them. I checked the palm path all the way down and back up the thighs, from 27% to 89% of the way to the knee. The palm centres stay 8.1–8.5 cm from the thigh axis. On the other three moves the hands stay on the hips, behind the ears or overhead.

I watched both looks against main, then moved the camera behind the shoulder on the good morning and overhead reach to separate the arms from the head and watched again. All 341 Node tests passed. No findings on those four at 15, 30, 60 or 120 Hz. The other 431 imported moves were unchanged.

Next separate the arm paths of the Y, fly, row, swimmer and kickback with a still base, then check whether the windmill turns the eyes towards the raised hand.

## 12 December · A Y, a fly and a row have different silhouettes

Six exercises share a stable hinge. The Y reaches forwards and out, the fly opens sideways and the row draws both elbows behind the shoulders. The swimmer passes under the shoulders instead of taking a shortcut behind the back. A stroke now takes 1.16 seconds instead of 0.8 to fit the longer arc. The kickback hinges at the elbow alone. The windmill keeps both soles flat, opens its stance and turns the head towards the high hand.

Watching the first recordings showed the camera turned the Y into another fly. I changed its view, separated the two reaches in the swimmer and widened the windmill, then watched again against main in both looks. No arm correction or checker findings on those six at 15, 30, 60 or 120 Hz. All six hinge tests and 344 Node tests passed. No other move data changed.

Next compare the full and half sun salutations and standing and seated folds. Watch for hands travelling through the legs on the way down and the head unwinding too early on the way up.

## 12 December · A hanging fold and a flat-back lift

Both sun salutations now fold below the hips. The full sequence rises halfway between folds and the half salute comes back with a long, straight reach. On the separate standing fold, the arms hang through a 2.25 second roll back up and the head follows last. Mountain breathing and the gentle upward salute turn the palms in at the top.

I watched all five in both looks against main. The first mountain pose trial sent the palms 28 cm ahead of the shoulders between two good frames. I adjusted their rotation and watched again. The entire arc is now within 4.2 cm of the shoulder plane. All five checked clean at 15, 30, 60 and 120 Hz. All nine hinge tests and 347 Node tests passed. Only those five moves changed.

Next check the seated folds, extension and windmill, especially where the arms cross the knees.

## 12 December · Four seated motions stay on the chair

Both seated folds start with the hands resting on the thighs, drop between the knees and come back up head last. The first path had a 16 cm wrist detour around the chest. The revised path has no arm correction and the forearm axes stay at least 14 cm from the shins. The extension opens the elbows while the palms cradle the head. In the windmill the reaching palm comes within 16 cm of the opposite toes on each side.

I watched all four against main in both looks. All 350 Node tests passed, including three new tests for those paths, and no findings at 15, 30, 60 or 120 Hz. No other move data changed.

Next compare the seated reaches to the side and across the body and check the resting hand against the thigh.

## 12 December · A reach across and a reach down

The resting palm now stays within 4 mm of its starting point on the thigh during each reach to the floor or across the body. The two overhead side bends bring the high hand over the head and the low one below the seat. The seated star lifts and sets down the shoe opposite the high arm.

I watched all five in both looks against main. The table reach hid its second arm and the star briefly highlighted both legs. I changed the angle, lengthened the reach and kept the active side highlighted through the intermediate poses. I watched those changes again. All 353 Node tests passed with no findings at four rates on those five moves. No other move data changed.

Next compare the two-arm overhead stretches. Check both palms stay together, give a five-second hold to the chair reach as cued, and distinguish moving the hips from leaning the trunk.

## 12 December · A clasp, a palm press and a five-second reach

The crescent now keeps the palm centres within 2 mm. The overhead side stretch and the C curve use overlapping simple hands for a clasp, with the wrists 16 cm apart. They suggest a clasp without modelling interlaced fingers. The chair stretch joins the hands in front before reaching overhead and holds for five seconds as cued. Reducing the neck counter-tilt also got rid of a 5 cm automatic wrist correction.

I watched all four against main in both looks. All 356 Node tests passed, including three for the grips, reach and hold. Only those four moves changed and all four checked clean at 15, 30, 60 and 120 Hz.

Next distinguish shifting the hips from bending the trunk while keeping the palms in place.

## 12 December · Four ways to move sideways

One exercise now keeps the hips still, one moves the hips and head in opposite directions and one glides the hips 14.8 cm with less than 4 mm of movement at either shoulder or the head. All three keep the hands on the waist. The fourth raises one arm overhead while the other palm slides 13 cm down the thigh. A short pause upright fixed a wrist that dipped into the leg when changing sides.

I watched all four against main in both looks. All 358 Node tests passed with no findings at four rates on these four moves. The other 431 imported moves were unchanged.

Next give the hip gate exercises both sides, check what the shoes do before each lift, and look at the related balance exercise. The original gate opener and closer animate only one leg despite the cues. These two moves will gain pose indices. They are outside the timer set.

## 12 December · Palm placement risk

Many of these motions need a palm to land at a particular point, facing a surface. I have been solving them in scratch by turning the elbow around the line from shoulder to wrist and sharing twist between the forearm and the hand. Next try giving authors that ability alongside aimLimb. The risks are a right hand facing backwards, reporting success for a grip the solver will move away from the body, or changing the classic script for everyone. Keep the helper in the author module. Reuse the checker's angle and body tests, test both sides and unreachable grips and compare the player bytes.

## 12 December · Both hips take a turn

The gate opener and closer now use the same camera and move in opposite directions, first on the left and then the right. The first four poses are still stand, turn in two stages and stand. Poses 4 and 5 add the second side. The knee stays within 2 cm of hip height during each turn. The moving foot lifted a little late in the first trial. Taking it straight up before the turn cut travel along the floor from 5.9 cm to 5 mm. The same change on the balance exercise reduced it from 4.7 cm to 4 mm.

I watched all three against main in both looks. All 13 balance tests and 360 Node tests passed with no findings at four rates on those three moves. No other move data changed.

Next test the palm placement helper on the grips it took to make these exercises.

## 12 December · Both hands can find a surface

Added `aimPalm` to `posable/author`. Give the hand, palm centre, the direction the palm faces and a rough direction for the fingers. It searches elbow positions and shares rotation between forearm and wrist. It checks joint limits, the body, the other arm and the ground. It returns ordinary pose angles or a reason for failure. This is a sampled search for a single grip. A narrow solution can be missed, and furniture, props, detailed fingers and transitions still need checking separately.

The waist example previously needed 157.6° of wrist twist with a fixed elbow and no forearm roll. I ran the new example in the guide. It hit the target with 28.1° at the wrist and 110° of forearm roll. The first reconstruction of both palms at every catalog pose found 40 fully straight arms with no elbow plane. Using the existing twist in that case recovered all **3,068 of 3,068** palm centres and directions on the second run. Reapplying the returned angles to each solved skeleton put every palm within 0.000000012 m of its target. The test allows the elbow position to change.

The four new tests and all 364 Node tests passed with the Node-only consumer. The classic script is byte-identical to the previous build. Next check the chest and shoulder motions, including a real use of the new helper for the overhead triceps stretch.

## 12 December · Six turns, reaches and shoulder movements

The trunk rotation now turns around still hips. The upper-back lift raises the arms first, then the chin. The posture reset goes from a slouch to a three-second hold. The rounded hug leaves room for the imaginary ball. Both open-arm stretches reach behind the shoulders. The push-pull moves the hands through 11.8 cm with straight elbows and no solver correction.

I watched all six in both looks against main. The arm obscured the head during the lift at 63°. I moved to 39° and watched again. The rounded hug also exposed a palm crossing and the push-pull a chest collision in early trials. Both now check clean at 15, 30, 60 and 120 Hz, as do the other four. All 368 Node tests passed with no other move changes.

Next check the grip on the raised elbow, the fingertips on the shoulders and the orientation of the fists during curls.

## 12 December · One palm on the elbow, four fingertips on the shoulder

Used aimPalm for the overhead stretch and watched it from behind so the hand sliding down the back stays visible. The other palm reaches within 6 cm of the raised elbow joint on both sides. The standing and seated shoulder touches now bring each fingertip within 8.5 cm of the shoulder joint. In the first curl trial the palms faced away at the top. With the new forearm and wrist angles the palms face in, 10.7 cm in front of the shoulders, and the elbows stay put.

I watched all five against main in both looks. All 371 Node tests passed with no findings at four rates on those five and no other imported move changes.

Next check arm raises and rotations. In the first comparison the lateral raise and the T looked much alike. Try different viewing angles and look at the elbow bend.

## 12 December · Thirteen raises, turns and pulls

The Y now shows two raised thumbs. The T reaches shoulder height before the shoulders draw back. A higher view shows straight elbows on the T and a slight bend on the lateral raise. Both front raises now show the path in front of the thighs. The seated breathing cycle opens wide on each pass. Two forearm rotations keep the elbows still. The snow angel and seated press start in a W with upright forearms. Pull-aparts keep both wrists at shoulder height and the seated row brings the elbows behind the ribs.

I watched all 13 in both looks against main and rewatched the T and lateral raise from the new angles. The 13 shoulder tests and all 377 Node tests passed. All 13 moves were clean at 15, 30, 60 and 120 Hz and the other 422 imported moves were unchanged.

Next check the last nine standing and seated arm exercises. The first video loses a swinging arm behind the body and foreshortens one forward reach.

## 12 December · Both hands stay in sight

The standing overhead reach now includes a small side bend. The seated version stays tall. The alternating forward reach shows both hands in front, with one leading by 22 cm. The pendulum swings one arm behind the hips while the other goes forward. The diagonal reaches from the opposite hip to an open palm overhead. The four quick extensions pass through two closed hands near the chin or shoulders before changing sides.

I watched all nine against main in both looks. The first pendulum view hid a swinging arm behind the torso and a high view made the forward reach look downward. I compared six angles and watched the revised clips. Both arms are visible at the ends of the swing and the leading hand is clear. All 381 Node tests passed with no findings on these nine at four rates. The other 426 imported moves were unchanged.

Next check rhythm and weight changes in the dance and comic moves. Some cues specify an action on every beat, but moving down and up each take a whole beat. Changing that timing can introduce jumps. Keep the listed tempo, count actual cycles against it and check the fastest changes. None are in the stretching timer.

### Preparing the remaining checks

The shared machine is busy. I am drafting movements and probes in scratch and leaving runs, playback and encoding until it is quiet.

Two risks worth checking next. A canvas that takes its size from its bitmap can grow every time it is drawn on a high-density screen. A size correction could freeze a responsive page. Probe both layouts and the timer before and after. Also test a deferred catalog script that runs after the player upgrades, and make sure a late lookup cannot overwrite an explicitly assigned move.

An author currently needs another checkout to rebuild a single imported exercise from its override. Test a local source snapshot containing just the fields the importer reads from the same upstream revision. The risk is accidentally changing the exercises, overwriting local work or including the snapshot in a page. Compare all generated files byte for byte with the external import, leave the external path available, include attribution and keep the source data out of the player.

## 12 December · Twelve dances keep their beat

The nod, bounce, hand flick, clap and fist pump now finish a full action on each beat. The chest pops forward 12 cm. The first version moved the wrists 32 cm at the same time and hid the motion. I reduced that to about 3 cm. The shoulder shimmy leaves the head still. The overhead clap meets within 2 mm. The sways now alternate heels while keeping both toes planted. The largest estimated gap outside the supporting feet fell from 11 cm in the trial to zero.

I watched all twelve against main and rewatched the revisions in both looks. The sixteen dance tests passed, including timing against the original bpm, as did all 386 Node tests. All twelve were clean at 15, 30, 60 and 120 Hz. The other 423 imported moves were unchanged.

The browser probes reproduced both issues noted above. At 2×, three direct draws grew a bare 64 × 40 canvas to 512 × 320 CSS pixels. Loading the two scripts with defer in player-first order left the bird dog marked unknown. Next fix and test these on disk before finishing the dances.

## 12 December · A canvas keeps its size across redraws

Drawing repeatedly at 2× now leaves a bare 64 × 40 canvas at 64 × 40 with a 128 × 80 bitmap. At 1.25× it has an 80 × 50 bitmap. The responsive example followed its parent from 64 to 96 and back. Padding stays outside the drawing. A player that upgrades before a deferred catalog can resolve the move at DOMContentLoaded or load. Setting a move directly cancels the lookup.

Both new regression tests failed on the previous build. All five focused browser tests, 386 Node tests and 42 browser tests passed with the fix. I checked the four loading orders on disk, including the missing catalog message. The player is 110,676 bytes, 44,926 gzip.

Next check the timer with this build, then finish the gestures that depend on the angle of the elbow or thumb.

## 12 December · Direction matters in a gesture

The raised thumb in the first hitchhike pointed forward. The new one points back, up and out on either side while the head turns with it. The sprinkler makes three stops with its straight arm within 2 cm of shoulder height. The robots keep right angles and pause before changing direction. The brush reaches the far shoulder twice. Both dabs tuck into the elbow. The four letters hold for a beat apiece. The running step, cart, arm swings and hitchhike pick up the moving foot before it travels.

Watched all 13 against main in both looks. I rewatched the hitchhike and sprinkler after a camera and wrist change, then moved 24 ms of return time to the first sprinkler stop so it lasts as long as the next two. All 24 dance tests and all 394 Node tests passed. No findings at four rates and no other imported move changed.

The unmodified timer copy also passed on player 133481d. Its 20 moves rendered at 1,596 sampled times. A separate copy with six extra mappings rendered 1,890. Both had zero mismatched times or failures across phone and desktop layouts and reduced motion.

Next work through the twelve remaining comic moves. The foot measurements caught a sideways skid in the stomps. Two other risks are a fist cutting through a knee and a landing that could be mistaken for an exercise. Preserve the caution and label that move explicitly for watching so the existing library and export warnings apply.

## 12 December · Six ways to walk

The waddle keeps its tiny steps while the zombie holds both arms straight with limp hands. The flat hands in the side-to-side walk now trade height and depth as the head slides. The dinosaur keeps its elbows tucked, the tiptoe leaves both heels high and the slow run swings the opposite fist ahead. I adjusted the rise and fall of the slow run and moved the shoes closer to their takeoff and landing points. At 120 Hz the measured slide fell from 3.2 cm in the trial to 6 mm.

I watched all six in both looks against main. A front view hid one lifted knee and the crouch in the tiptoe. A second pass with a side angle made both visible. All 400 Node tests passed. Measured foot slide was under 1 cm on all six at 15, 30 and 120 Hz and the checker had no findings at those rates or 60 Hz. No other imported moves changed.

Next recheck the six remaining comic moves. The first landing's elbow went through the raised thigh on the way down and the solver had to move the hand by 14 cm. The new path should clear the knee without help.

## 12 December · The last six imported moves

I watched the six in both looks against main, including both sides of the flamingo. The shoes lift before travelling. At 120 Hz the measured slide fell from 35 cm in the first flamingo trial to 5.5 mm. The sumo keeps the palms 8.3 to 9.7 cm from the thigh axes. The watch-only landing goes past the knee with zero automatic wrist correction and stays down while the face lifts. The guitar strums vertically, the flaps reach the armpits and the scratch stays beside the head before a hop changes hands.

All six passed at 15, 30, 60 and 120 Hz. The support test assumed only one move stood beside a chair without holding it. It now checks both, including that the hands stay clear of the rail. All 406 Node tests passed. No other imported moves changed. All 435 entries now have local adaptations.

Next make those edits rebuildable offline as planned. After that, check an authoring shortcut for comparing a draft against a library move from the same checkout. Risks include picking the wrong bird dog and scaling the old and new movements to different times.

## 12 December · One checkout is enough to edit a move

Saved the original keys, timings and English fields from the same 11 Desk Break files at `8d475aa` with their attribution. `npm run import:desk-break` now applies local edits to that data. An external checkout can still preview an update with `--out` or replace the saved source. A missing exercise with an override stops a refresh before it writes. I tested a partial source in a separate copy and checked that removing an override brings the original pose back.

Running the external importer produced no diff in the catalog or exercise files. The offline import into a fresh directory then matched those 12 files byte for byte. All 11 import tests and all 408 Node tests passed. `npm run typecheck` covered 456 current moves and 435 upstream records. The additional 233,920 bytes are only in the source file. The build left every file in dist unchanged.

Next compare a draft directly with a named exercise and record two angles in one clip. Verify the four tiles against independent renders, including the two different moves called bird dog.

## 12 December · One recording can check both depth and timing

The renderer takes an exercise ID, a single JSON file or a built checkout after `--before`. Each repeated `--view` adds a column or a comparison pair. A reference plays at the same fraction of its cycle as the draft. The paired page still uses closer pose and hold alignment for its fixed selection.

All seven renderer tests passed. The two-angle test compared the decoded PNG with four independent draws, pixel by pixel. A draft from the imported bird dog selected that variant when paired with a checkout. I watched it next to the timer’s bird dog and saw the different limb order in both views. The original toe raise beside the corrected one worked at both angles in both looks.

Next check small movements like the standing pelvic tilt. An optional close view of the highlighted parts could make them easier to see. The risk is zooming or cutting off a moving joint when the highlight changes. Fit the union of the highlighted parts for the whole motion. Compare all existing views before adopting any new default for a move. I also spotted that chair placement reads only numbered poses, which could miss a hand that braces partway through a reach. Reproduce that separately.

## 12 December · A steady close-up on what moves

Select Close-up in the move library or use `view: 'focus'`. The crop covers every highlighted part of the movement, including a hand-held weight and either side of a switch. It keeps the original camera direction. A move without highlights shows the whole figure.

I watched the toe raise and standing pelvic tilt in the full and close views in both looks. The small rotation of the waist is clearer up close, but I kept the original full views to show stance and setup. The tilt test measures over 2.3 times the scale at the hips. I projected body surface and finger points from all 70,703 frames at three sizes and angles. None of the 6,655,893 samples were cropped. Of 456 moves, 405 use highlights and 51 fall back to the full bounds. All 2,736 images compared at the old settings were pixel-identical. Type checking, 411 Node and 46 browser tests passed. The script is 110,913 bytes, 45,068 gzip.

I measured the joint positions, angles and highlights at both ends of all 19 repeated ranges in the timer and the six extra mappings. No jumps at the precision of the comparison (0.00001 mm and 0.00001°). Next fix a separate chair bug. In a two-waypoint grip the chair stayed straight ahead, putting the palm 16.8 cm beyond the rail. Moving it can affect every existing one-handed balance. Test both sides, inherited contacts and the whole catalog.

## 12 December · A brace can be brief

The chair now uses the same hand declarations as the movement, including waypoints and overrides of move-wide contacts. On both sides a two-waypoint grip at 33° changed from 16.8 cm beyond the rail to resting on it. All ten variations across five arm angles reached the rail without a checker finding. All 24 support and balance tests passed. `node cli/audit.mjs --strict --details` reported 456 clean, zero errors and zero warnings.

Next compare both sides of the couch movements at several angles. A clearer view of both hands can hide the crossed ankle or shorten the visible lean. Change the starting view only if the whole action reads better. Also keep a regression check for the original timer’s repeat points so a later move edit cannot silently break a range.

## 12 December · A repeat must come back to the same pose

Added the 12 repetition ranges used by the unmodified timer to the test suite. Checked those and the seven extra ranges for position, rotation, highlight and hand shape. The shake-out has no subrange and gets the same checks over its whole cycle. At the end of a loop the test reads the final frame directly. Sampling the duration can wrap to the first frame and hide an error. All 13 stretching and timing tests passed.

Next choose the couch angles after watching the trial in motion. Then check two camera risks. A custom side angle can make the depth row identical to the primary view in the checker. A manual view on the comparison page must preserve each original view when switching back to Auto. I’ll also measure how much memory stays in use after playing all the pairs.

## 12 December · Both hands show during hip rotations

I watched the two couch moves side by side with two camera trials in both looks. For the alternating hip rotations I raised the view from 6° to 20°. The gap between knee and palm centres grows from 5.2 to 14.9 pixels at 200 × 160. The knee still travels nearly 18 pixels sideways. I kept the original three-quarter angle for figure four because a view from closer to the front shortened the lean without revealing the far hand for the whole motion. All 20 framing, stretching and timing tests passed. Hip rotations stayed clean at 15, 30, 60 and 120 Hz.

I also ran the current solver and checker on the 445 original moves. They found 53 errors and 186 warnings across 124 entries. The joint limits and eleven numerical thresholds match the original. All 445 category and ID pairs still exist and pass on their revised data. Keep the original run’s own 73 errors and 121 warnings as the baseline.

Next fix the depth view in the sheet. I reproduced an exact duplicate using a full view with a custom 82° turn and 9° elevation. In the actual library 12 custom cameras put the depth check within 10° of the original line of sight. The closest was less than 1° away on the standing hamstring stretch. Guard the old primary view against any change.

## 12 December · A second angle that reveals depth

The sheet now chooses the second view from the actual camera direction, including views from behind. A custom floor view keeps the overhead check when it shows a different axis. The JSON schedule reports both view names. Of 397 custom cameras, zero now look along a line within 30° of the second view. The smallest angle between views across all 456 moves is 38.21°. The deliberate duplicate went from 0° apart to 81.2°.

I inspected the standing hamstring sheet. The profile shows the hinge and the front view shows both hands around the same thigh. All 13 framing and sheet tests passed, including a real Chromium sheet. All 2,736 primary images comparing the new and previous camera code were pixel-identical.

Next let the comparison page switch both figures to the same angle and limit how many full motions it keeps. In my Chromium test two trips through all 22 pairs left 46.65 MiB on the JavaScript heap after garbage collection. Changing the angle during a pause should leave both figures on the exact same frame. I also noticed the sheet repeats “Via” on unnamed waypoints.

## 12 December · One angle for both figures

The offline comparison now switches both sides to front, side, above or behind. Auto view restores each original angle. The four short notes include links to a weight exercise and a close-up. The page keeps the last three solved pairs for stepping back. Retained JavaScript heap after two passes through all pairs fell from 46.65 to 16.06 MiB at both 360 and 1280 px in headless Chromium. A distant revisit requires solving again. Median selection time on the second pass rose from 2–3 ms to 30–31 ms on this laptop.

The test compared 220 images for all 22 pairs and all five camera settings at the same paused time. All matched. Separately, 440 original images matched archived main. No layout shifts, overflow or external requests at seven sizes from 320 × 640 to 2560 × 1440. All four pages loaded offline in Firefox at phone and desktop sizes, and the standalone HTML download reopened there.

A further check ran the normal 30 Hz player at three intermediate times between every two frames. Across 210,741 extra samples, one move raised two joint-limit errors that checking only the baked frames missed. Both arose in the upward salute at 0.71 s. Next investigate the transition through horizontal arms. Changing the arm angle can twist the palms or take the sweep out of its plane. Recheck the whole path, both directions, including between frames. The crop test found no clipped full-body moves in either look at three sizes. Three foot close-ups intentionally let the legs run out of frame.

## 12 December · Four shoulder turns pass the finer check

A shoulder passing through horizontal can move smoothly while two of the three angles used by the checker change very quickly. I found three more examples by subdividing the part of each arm and leg path near 90°. The new test reproduced the problem on the mountain breath at 1.51885 seconds.

The upward salute, standing sun salutation and mountain breath now all pass through exactly horizontal instead of 89°. On the reverse fly I changed the two twist angles together. This kept the wrist within 2 mm of the previous path at 30 Hz. Stopping at 90° instead would have moved it 37 mm. I watched the revised movements beside the last version in both looks. The hand paths and body positions still agree visually. I removed the videos.

All 13 hinge and importer tests passed. The four moves passed at 15, 30, 60 and 120 Hz. A separate sweep of all 456 moves at those rates, with 128 subdivisions in each changing near-horizontal interval, found no remaining arm or leg limit violations there.

Next make sampling the actual playback path available in both checker commands. A new bake at higher frequency can plant a foot differently. Preserve the existing frames, bound the memory cost and retain the exact time of a reported issue. Rounding the upward salute's time to 0.71 seconds made it impossible to see the fault at the reported time.

## 12 December · Check what the player draws between poses

The checker and audit now accept `--substeps`. Four steps check the original samples plus the quarter, halfway and three-quarter points in each interval. The same samples drive measurements and footwork. The typed `playbackFrames` helper stays in the authoring module. It keeps exact contacts and the actual final frame, even when sampling the duration would wrap to the start. The default budget limits each move to 18,001 samples. Timed findings keep full precision in the data.

A regression test reintroduced the 89° sweep and reproduced a shoulder violation at 0.70875 s that passed the ordinary check. `node cli/audit.mjs --strict --substeps 4` checked 281,444 samples across 456 current moves, all clean. `npm run typecheck` passed and `npm test` passed 419/419. The classic script is 110,954 bytes, 45,156 gzip.

Next fix the repeated waypoint labels. I counted 1,760 unnamed waypoints across 225 moves and 270 explicitly named waypoints. The player should show a useful cue instead of flashing “Via 1”. The sheet, demo, checker and renderer should agree on how to locate a waypoint. Changing cues risks losing an author’s own label or changing numbering on the timer. Keep the underlying labels, times and pose indices intact and test supplied cues, including one that looks like a generated name.

## 12 December · A waypoint can be a cue or just a turn

The player keeps the nearest meaningful cue through unnamed waypoints. The move library and sheet show a waypoint's position in the data. Use `--pose 0 --via 1` on a check or a PNG render for the second waypoint after the first pose. The underlying frame label, pose number and time still match the old values. An explicitly supplied “Via 1” stays visible.

I reproduced the placeholder in the player before the change. The 27 CLI, sheet and solver tests and three focused browser tests passed. I compared the PNG with a render at the same time and inspected the upward salute sheet, where both views mark 0.70 s. I also visited 951 numbered poses and all 2,030 waypoints in the 264 relevant moves in Chromium. No wrong names, changed indices or unnamed cues on the canvas. All 270 explicit waypoint names survived. Build size is 111,356 bytes, 45,317 gzip.

Next check successive images in both looks for sudden changes and watch suspect points before changing anything. A fast but deliberate movement and an object popping through a limb can look alike to a pixel count. For the final checks use a clean archive in scratch so that an install or rebuilding from nothing never deletes files here. Test the timer both with only the script replaced and with the timer’s own vendor command, in two other scratch copies. Recheck all 20 moves beside the original.

## 12 December · One shift of weight per step

At 6d17793 all 421 Node tests passed. A clean archive without dist produced byte-identical files after npm ci and npm run build. Type checks passed there too.

I checked 113,602 frames across 456 moves in both looks at 24 fps. I used the largest changes between neighbours to choose clips to watch. Some were just fast moves. On the penguin, zombie and Egyptian walks I saw a hitch as the feet traded places. Each torso now follows one continuous arc. Measured at 32 intervals on one step, the Egyptian walk's head used to travel 260 mm farther than the direct path, including a 14 mm reversal in one interval. Now it travels 11 mm extra with no reversal. The penguin's extra travel fell from 33 to 3 mm and the zombie's from 37 to 20 mm. I watched both revised looks alongside the last version and removed the recordings.

The new test failed on the old path. All nine walk and importer tests now pass. All three walks passed at 15, 30, 60 and 120 Hz and between baked frames at 30 Hz.

Next review the soles of the standing exercises. The movement report includes intentional slides and pivots. Prioritise leg swings and raises where the cue calls for a free foot. Lifting a shoe too early can spoil the braced hands, tilt the wrong knee or leave the figure unsupported. Measure the support foot and hands as well as the moving leg and preserve the timing.

## 12 December · A free leg clears the floor

In the two standing swings and the leg circles the moving sole used to travel 25 to 26 cm within 6 mm of the floor. All three now stay at least 2 cm clear. Turning the camera around the chair shows the crossing foot and the circle. The five standing raises, curls and stretches now take the weight on the other shoe first. The quad stretch grips the ankle with the free hand. The palm centre is 5.5 cm from the ankle joint.

I watched the new swings beside 6d17793, changed two views, then watched the eight complete cycles in both looks. My first attempt at the lifts left too much travel until the end. In the revised paths, the fastest of 32 equal intervals travels less than twice the average on each rise. The moving soles travel less than 4 mm per contact in those five exercises at 15, 30, 60 and 120 Hz. Both looks keep the same beat, hold and pose count. I deleted the recordings.

All five new tests failed on the previous data. All 16 rail and support tests now pass. The eight moves passed the four rates and four subdivisions of the 30 Hz playback path without findings.

Next check the unsupported marches, knee taps and balances. Moving a contact boundary could change when both feet carry the weight. Preserve the high points, grip, step timing and passing stance, and check the whole transition at several rates.

## 12 December · A shoe can slide between two clean frames

Checking only at 30 Hz, the high-knee march appeared to have no floor travel. Sampling the same animation four times as often showed 39 mm of movement while the sole was near the floor. In the regular march that number was 91 mm.

There is now a short lift at each transfer in seven marches, including the arm circles. I watched them in both looks alongside the earlier versions. The opposite arm still leads, the knee heights are distinct and the circle can finish in time with the steps. I removed the recordings.

The new test failed on the old data. All 34 cardio and upright tests pass. Across these marches the largest travel per contact was under 8 mm at 15, 30, 60 and 120 Hz and on a four-way subdivision of 30 Hz playback. All seven have a foot on the floor throughout. Estimating balance from the soles alone gives a gap of up to 38 mm on a stride. This is a drawing check and does not model momentum.

Next keep the one-legged holds steady until the shoe has left the floor. Retain the grips and arm paths on knee hugs and keep planted feet in place on both sides.

## 12 December · The knee comes across after the shoe leaves the floor

I revised the two standing knee hugs, three standing crunches, the cross-knee tap, pull-down and knee raise. The opposite hand still meets the lifted knee and the crunches keep both hands beside the head. I watched them beside the earlier versions, including both sides of the long knee hug, and removed the films.

The cross-knee tap used to travel 150 mm near the ground in one contact. Its maximum is now under 4 mm over the four rates and the extra playback samples. All eight stay under 10 mm on those runs. The new test failed on the previous data. All 35 cardio and upright tests pass, including the grip, elbow reach and highlight checks. No audit findings on the eight at 15, 30, 60 or 120 Hz or on the subdivided 30 Hz path.

Next inspect the backward balances in profile. The head and the leg should move together through the hinge. Retiming just the shoe can make the head lurch at the end.

## 12 December · A planted leg carries the hinge

The new test reproduced a sliding foot in the one-leg balances. I watched the releases alongside the earlier versions, including the two chair holds and Warrior III. I kept the old hinge timing at the start of the lean, then coordinated the head and reaching arms with the free leg. The long holds still land on the same poses. I removed the recordings.

The maximum sole travel per contact on the 30 Hz path with four subdivisions stays under 10 mm on all nine. Each has a supporting foot throughout. All 32 balance, support and yoga tests passed. The nine had no findings at 15, 30, 60 or 120 Hz, or between the 30 Hz samples.

Next check the sideways step and the three clock taps. In the step, the estimated centre of mass gets 16 cm outside the sole footprint before the new foot lands. A premature transfer can read as a fall. In the tap, too much lift might hide the intended toe touch. Keep the two-second balance and all three floor contacts.

## 12 December · A side step lands before the weight crosses

I watched the two movements against the previous take in both looks. The lead foot now reaches sideways while the body stays over its support. The arms open through the transfer and the two-second balance still reads on each side. The three clock taps keep their original targets, with cleaner lift into and out of each one. Removed the comparison film.

At 30 Hz, the largest gap between the estimated balance point and the shoes dropped from 162 to 21 mm in the side step. The clock foot used to travel 113 mm close to the floor in one contact. Now the maximum is 2 mm. The new regression failed before the change, then all 15 balance tests passed. Both moves were clean at 15, 30, 60 and 120 Hz and with four subdivisions on the 30 Hz path.

Next inspect the standing hip circle, where both feet drift, and the step between lunges. Fixing a foot without adjusting the knee can distort the arc. Check hands, knees and shoulders through the whole turn, and preserve the original holds.

## 12 December · The hip circle stays centred

The previous animation turned the whole skeleton by 40 degrees and moved the shoes with the pelvis. I separated the camera angle from the exercise. The feet stay planted, the knees flex in turn and the hands follow the waist. One slow circle takes 3.36 seconds instead of 1.8. I tried elbow guides and adjusted forearm roll to avoid a wrist kink and an interpolated joint-limit warning.

From the front quarter and side I watched the new circle in both looks alongside the previous one, then deleted the video. The waist turns on a radius of 104 to 105 mm. The old palms moved up to 97 mm vertically relative to the hips. Each now stays within a millimetre of its target. The test failed on the old version and all 18 upright tests passed on the new one. The four bake rates and four-way playback check were clean.

Next check the long step between the lunges, including the hand on the hip as the pelvis tucks. I’ll watch the crossing foot as well as measuring the floor contacts.

## 12 December · The heel leads the step between lunges

The hip flexor stretch and overhead lunge now bring the front foot back to a steady stance before the next step. The figure rolls from the front heel onto a flat shoe. I watched both directions against the previous take in both looks. The first attempt shortened the overhead arm's return too much. A second recording confirmed the fix. Its peak hand speed is 2.18 m/s, down from 4.05 in that draft and close to the prior 2.26. Both recordings are gone.

The new test failed on the old data. All 8 yoga tests passed. In these lunges the estimate of travel during one floor contact was 98 mm at 30 Hz. Neither now exceeds 8 mm over the 15, 30, 60 and 120 Hz checks and four-way playback samples. No checker findings, no gap between the planted heel and the floor during the hold.

Next compare Warrior I, the reverse lunge, the forward toe tap and the step behind for a side stretch. Differentiate a heel that should roll and a sole that should stay down. The main risks are breaking the grip while stepping or letting the knees cross into each other.

## 12 December · Finding an exercise by what the figure does

While the next motion run waits for the machine, I am preparing one more part of the authoring workflow. Searching the imported index misses the 21 other exercises and cannot find cues such as “hands behind one knee”. The browser already offers a JSON download. I want the command line to locate the same starting points and save one move as editable data.

The risks are confusing the two variants of bird dog or glute bridge, overwriting an existing draft, and dropping the Desk Break notice when extracting one move. Only an exact ID can create a copy. Keep the existing custom-first rule for short IDs and offer qualified IDs for both variants. Check all three cases and compare the offline page with the command.

### A phone check that can leave the checkout

The device test loads two scripts from a sibling directory, which makes the physical check hard to carry out on a phone. After the search and footwork checks I will have the build make a self-contained offline copy with just the timer's bird dog. The risk is timing an empty page or an offscreen player and reporting a smooth result. Test a file copied away from the rest of the checkout, require the player clock to advance, keep both figures' measurements visible, and interrupt measurements when hidden. The file is for a future physical check. Only headless browsers run here.

## 12 December · One search for people and agents

The offline move library and `node cli/find.mjs` now search the same names, full IDs, props, supports and cues. A cue match shows the sentence. `hands behind one knee` finds the timer grip in both places. The command can also write a single, editable move with the original credit. The search stays out of the player.

All 456 qualified IDs found their own entry first. I saved the Desk Break bird dog outside the checkout. The strict checker passed its four poses and 8.8 seconds. Tests verified the full notice, the custom version for a bare ID, and that partial names and existing files do not get overwritten. Re-importing all 435 moves left their files unchanged. All 17 targeted Node tests and all nine browser tests passed. The first runs caught a command parser missing its positional arguments and Enter reopening the search on a phone after selecting a move. I fixed both. One browser launch also timed out in the external quiet-machine wait. On the rerun I waited before Playwright starts its launch timer as well.

Next apply the four tested steps and taps, then verify the portable device page.

## 12 December · Four more exercises get a real step

I checked the toe taps, Warrior I, crossed-leg stretch and back step to knee drive against the preceding versions. The new shoe contact regression failed on the previous library. Each side now lifts its free foot between floor contacts, including when it crosses behind. In the first revision of the reverse lunge, the head accelerated into the weight transfer. An extra step between the two soles meeting and the toe rolling away reduced the peak head speed from 1.22 to 0.84 m/s. I watched it from the front and its own angle in both looks. I deleted both review videos.

All four pass at 15, 30, 60 and 120 Hz and the playback check at four substeps. All 47 balance, yoga, upright and limb-crossing tests passed. Neither shoe travels 10 mm during any single floor contact in those samples.

Next verify the single-file phone check described above away from the rest of the checkout.

## 12 December · One file to take to a phone

The build now emits `dist/device.html` (118,344 bytes) with the actual player and the timer's bird dog. The page measures five seconds at a time, keeps both results on screen and cancels an interrupted sample. The player script remains byte-identical.

Two new browser tests passed from an empty directory in Chromium. They measured both looks and discarded paused or offscreen samples. In a separate run I activated a second tab, froze and resumed the first tab and returned. The clock read 0.016606 s at hide, freeze, resume and show. It advanced to 0.266606 s afterwards. Hidden time reported by the page was 0.0 ms. One laptop sample at 360 CSS px and 2× gave 60.0 fps for Round and 48.2 for Blocky during another check. Repeat separately in the final checks. This is still a laptop.

A direct data comparison with main found seven circles which retain the original pose data and already had smooth curves on main. Having an override was not enough to tell whether their cues had been addressed. Next measure and watch those seven. In particular check hands that should rest on knees or hips, small working joints that can disappear in a long shot, direction changes and whether rolling arms cross. An angle fix risks cropping the other side. Adjust the moves where needed and rerun the full checks afterwards.

## 12 December · Seven circles that needed another look

The original seated circle passed the checker even though a palm moved 280 mm vertically relative to its knee. The standing circle moved the hands up to 128 mm relative to the waist. Both now keep the palms within 1 mm of the starting grips while the head draws a circle over 25 cm wide. I changed the angle after watching the far elbow disappear. The seated ankle now goes both ways on both feet, the wrists turn detailed hands, the elbows circle with fingertips at the shoulders and the two rolling forearms keep the hands 24–25 cm apart two beats per turn.

I watched all seven next to main in both looks, tried a second camera on the torso and arm circles and checked the whole seated figure as well as the feet. I deleted the review videos. All six new regression tests failed on the old data. All 64 targeted tests passed after. The tests include the area enclosed by the path so rocking on a diagonal cannot stand in for a circle. All seven passed at 15, 30, 60 and 120 Hz and the four-substep check.

Next inspect the framing of the wrist close-ups. The selected camera can show the cut end of a forearm at the bottom of the picture. Changing the close-up risks obscuring the fingers, especially in the timer's optional tendon glides, so compare those before committing a change. Then repeat the full library and stretching checks.

### What the close-up test found at 125% zoom

The edge of the elbow is gone in the stills. My first replay test found that at 1.25× pixel density the same picture could differ on a second draw. I reproduced this on the preceding build too, before adding the fade. A fresh canvas differed from a reused one in 188 of 576 renders of the six hand moves. The background stops at the fractional size of the canvas while the bitmap is rounded to a whole pixel.

Check the right and bottom edges in a full-body view as well as a close-up and cover the whole last pixel. A change to the shared studio could affect every move. Compare both looks across all 456 at 1× and measure repeated draws, switching angles and palettes, at fractional scales. Keep the elbow mask separate from the rest of the picture.

I also found that the declaration for the full catalog promises an attribution even for a selection of only local moves. After the rendering checks, make the optional field explicit in the types. Verify both the presence of the full credit on a mixed pack and its absence on an all-local pack.

## 12 December · Stable hand close-ups

I watched the six hand moves next to the previous player, in both new looks, and removed the films. The wrists still show the turn while the upper ends of the forearms fade out. A mask on a small reusable canvas leaves the fingers and other arm alone. On a tall screen, a view that used to end at a hard polygon now tapers into the background. With the supporting hand pointing towards the lens in the wrist extensor stretch, very little of its forearm shows. I will check a steeper angle before keeping that view.

At 255 × 179 and 1.5× density, bird dog left 651 edge pixels partly transparent in both looks. Filling to the actual pixel boundary fixed that. A second resize check caught changes in the antialiasing of the masked arms after a larger render. I isolated that to the clipping boundary and fixed it. The 576 replays now have zero differences, covering two aspect ratios, both looks, two palettes, changing angles and 1×, 1.25× and 2× density. All ten studio and hand browser tests passed. Of 2,736 normal-size images across the library at 1×, the only changes from c45fa22 are the 36 hand close-ups.

Next check the camera on that wrist stretch, then finish the catalog type check described above and the final documentation. A steeper view may hide the direction of the fingers. Keep both sides legible.

## 12 December · Keep the bend visible

I compared five angles from 22° to 54° and measured both sides. At 38° in a 200 × 150 preview the pressing forearm spans 26.7 vertical pixels instead of 10.4. The straight forearm spans 42.7 instead of 25. The long middle fingertip still extends 20 pixels below the pressing fingers. Steeper angles hide more of the stretch.

The new framing assertion failed at 22°. All 21 framing and hand tests passed at 38°. I watched the change from reach to press on both sides and deleted the recording. Only the camera of this one move changed.

Next address the TypeScript error for packs of local moves. I reproduced TS2741 in a strict consumer without the optional credit.

## 12 December · One catalog type for packs and the demo

`MoveCatalog` now describes the data script for both a full library and a smaller pack. The credit is optional on a selection without Desk Break data. The strict example that gave TS2741 now compiles. The type test also requires a check for the optional credit before reading it.

`npm run typecheck` passed for Node, the browser, 456 local moves and 435 upstream moves. The six search and pack tests passed, including the full notice for mixed output. All three scripts and the portable phone page are byte-identical to the previous commit.

Next make the documentation easier to enter from scratch, verify the examples and link targets, then start the final clean build and full playback checks.

## 12 December · A shorter route to the first move

The README now points to the library, the authoring workflow and the release checklist. The guide links straight to placement, measurements and diagnostics and uses the strict checker for the first example. The glossary explains waypoints and supports. The rendering decision distinguishes the original size estimate from the current build and notes the actual limits on drawing many figures.

I checked 52 local links including section anchors and ran all five complete JSON moves and all four JavaScript examples in the guide. All the moves checked clean. The reach example put the palms at ±0.24, 1.05, 0.36 metres. Bird dog at 2.71 s planted the right hand and left knee. I ran the guide's checker and renderer, inspected its two-angle sheet including the return, watched the 235-frame movie in both looks and removed it. All nine author tests passed, including a new regression for the five JSON examples. The rebuild did not change dist.

Next verify the branch from a fresh archive with no dependencies or build products, the whole library in the browser, the comparison against the archived main and the stretching page in scratch with its unchanged code. Use separate copies so a vendor rebuild cannot affect the original. Record the results and any decisions still open here and on the bead.

## Final checks

These results use the same code and generated files as `99d97c2`. The later commits record verification.

| Check | Main as found | Final |
| --- | ---: | ---: |
| Library entries | 445 | 456 |
| Entries with no diagnostics at 30 Hz | 365 | 456 |
| Errors (affected moves) | 73 (26) | 0 (0) |
| Warnings (affected moves) | 121 (62) | 0 (0) |
| Static in either look | 2 | 0 |
| Classic script in bytes | 113,252 | 112,529 |
| Classic script after gzip | 31,231 | 45,785 |

The [port alone](#12-december--strict-typescript-port) matched every baked frame and all 2,670 pixel checks before the movement changes. It was 64,620 bytes raw and 24,940 gzip. The finished player includes the new solver, checker and rendering features. Its raw size fell 723 bytes versus main, while gzip grew 14,554 bytes. The separate optional demo catalog grew from 262,468 to 1,316,027 bytes (44,557 to 170,722 gzip). A page can still take only the moves it uses.

### 12 December · Fresh checkout verification

I made a fresh archive of 99d97c2 in scratch without dist or node_modules. `npm ci --no-fund --no-audit` added five packages. npm warned that its allowScripts list does not cover esbuild's postinstall. No permission change or extra step was needed on this machine. `npm run build` reproduced every tracked dist file byte for byte, including declarations, the two standalone scripts for the demo, the player and the single-file phone check.

`npm run typecheck` checked the browser, Node, all 456 moves and 435 upstream inputs. `npm test` passed **445/445**, and `npm run test:browser` passed **54/54**. Neither skipped a test. The browser run used headless Chromium and FFmpeg, with the wait for Godot also applied before Playwright starts its launch timer. A second recursive comparison of dist after the tests found no differences.

Next compare the audit with main and replay the whole catalog. Recheck the stretching page and both figures at the same build.

### 12 December · All 456 moves play in both looks

`node cli/audit.mjs --strict --details` reported **456 moves, 456 clean. 0 errors on 0 moves, 0 warnings on 0 moves.** The same result held at 15, 30, 60 and 120 Hz, with 35,919, 71,124, 141,962 and 283,229 frames respectively. `node cli/audit.mjs --strict --substeps 4` checked 283,128 samples of the 30 Hz playback paths, also clean. The original 445 category and ID pairs remain. There are 11 additions. Reimporting the original 435 Desk Break entries from the upstream files reproduced the checked-in move files.

Main's own checker on its data gave 73 errors and 121 warnings. As a control, I also ran the new solver and checker on those untouched moves. They still find 53 errors and 186 warnings across 124 entries. The original joint limits and all eleven numeric tolerances I compared are unchanged. The new data passes the additional checks on those same 445 entries as well.

`node cli/render.mjs --all --strict --json` drew 28,283 samples per look in offline Chromium. Neither look had a static move. The least active move showed four distinct images. The minimum across the timer moves was 16. The original playback run had two entries frozen in at least one look.

The comparison contains all 20 exact timer IDs plus toe and calf raises. Its 22 original move records match main, as did all 440 original-side images across five times, two palettes and both looks. Rebuilding the baseline left no diff. On a fresh load the comparison kept its layout at seven sizes from 320 × 640 to 2560 × 1440, with no external requests. I also stepped through every pair at eight sizes with motion enabled, including 2560 × 1080. The controls stayed in place, text fitted, buttons met the 44 px target and hover transitions worked. In Firefox all four pages loaded offline at 360 × 800 and 1280 × 820. Saving a script preserved its exact bytes and the saved bird dog opened offline.

Next retest the timer first with the script alone and then with refreshed moves. Confirm the page's view of each exercise in motion and check the standalone device page. Use only scratch copies of the consumer because its vendor command writes files.

### 12 December · The timer accepts a direct script swap

I extracted the integrated page at `5b26836e4` again into scratch. With **only** `figure/posable.js` replaced by the new `dist/posable.js`, all 20 moves worked with the original move data. A recursive diff verified that no other file changed. Then I ran the page's own `node figure/vendor.mjs <clean-checkout>` in a separate scratch copy. It reported `figure/: player a2b70cc, 20 moves (10 from Desk Break)`. Only the two generated files differed. The stamped script and moves together went from 133,534 to 156,012 bytes, including more detailed pose data. Running the vendor command from a fresh clone now needs `npm ci` in Posable once for the build tools.

In each copy I went through all four timer groups from disk, including the tile images, mounting, pause, resume and close. I sampled each of 76 timed segments at seven instants with Round at 360 × 800, Blocky at 1280 × 920 and Round with reduced motion at 360 × 800. The timer and `timeAt` agreed on every one of the 1,596 times for each copy. No missing or failed figures. With only the six proposed mappings added to a third scratch copy, 29/29 exercises had figures (26 distinct moves). All 1,890 timing checks passed.

I switched between two tabs, froze and resumed the page in headless Chromium and saw 0.0 ms of hidden clock advance. On this laptop, in a 360 × 800 emulated viewport at 2×, the standalone check measured 60.0 fps for each figure over five seconds at 656 × 492 pixels. A physical phone remains untested.

I replayed all 20 against main in both looks, in ten short videos. The couch and braced hands, the curved back in cat and cow, the resting arms in the bridge and the clearer changes of side in the knee hug stand out. I deleted the videos. The back extension's rear angle shows both hands but foreshortens the lean. Next compare other angles against both cues at timer size. The risk is trading a clearer bend for a hidden grip, so change the camera only if the result improves overall.

### 12 December · How far old moves get with a script swap

I compared twelve angles for the standing back extension and replayed the four closest in both looks. At 328 × 246 the head moves 28.2 pixels relative to the hips, up from 26.1 on main. Changing azimuth from 123° to 106° adds 3.6 pixels of lean but takes the gap between palms from 21.1 to 10.7 pixels and puts the near elbow in front of one hand. I kept 123° for the automatic angle. Side view is available on the comparison. I drove Play all with a 100 ms clock step in Chromium. Each look passed all 22 exercises and returned to the first in 1,183 steps.

I also played the 445 original JSON entries unchanged in the new player. All loaded, with the original 21,302 samples per look. Two still failed the static-image check, standing and seated toe raises. Both had zero toe travel on main too. The new catalog fixes them explicitly. A minimal new draft containing just `foot: [-30, 0, 0]` still loses the same movement to an automatic flat plant. Declaring a pivot in that draft gives 10 cm of toe motion over still heels.

Next try automatic rocking of a grounded shoe in a fixed stance when the author only changes ankle pitch. The risk is pinning a free foot, turning a squat into a heel raise or ignoring a deliberate contact. Check raised ankles, steps, squats, turns, lifts and explicit constraints, compare every shipped frame against this commit and replay the old data. Keep this only if the visible faults improve without disturbing the current library.

### 12 December · Final handoff

The last experiment inferred automatic pivots for ankle pitch. My comparison of all 456 current moves found no changes to their baked frames, but eight old inputs behaved differently. The new inference still needs its own tests of deliberate flat contacts, free ankles and single-foot support, plus a full playback run. I will restore only my two experimental source files and their five generated outputs to the last fully tested version. Check the names first to avoid discarding unrelated edits, then compare the entire distribution with the clean build.

Restored those seven files. A recursive comparison of both `dist` and `pages` against the fresh build found no differences, and only this log differs from `99d97c2`. The offline comparison therefore plays the final code and data. No MP4 or WebM files remain in the run folder.

**Follow-up for old files.** Revisit automatic ankle pivots separately. Both standing and seated toe raises in the current library already lift. For an older draft, use `"contacts": ["footPivotL", "footPivotR"]` or take the updated moves with the script. Keep the existing warning for an intentional flat plant that erases the motion.

I recommend merging the private branch and trying the [device check](../dist/device.html) on a physical phone before a release. Mike decides on the six optional timer additions, the default look (still Blocky), a project licence and whether to publish anything. I left main and the stretching code untouched. Next record the results on the bead and sync it.

## 13 December · Round and private main

Mike chose Round, requested the merge and asked for a landing page and a portfolio toy. Keep Posable private. The risk in changing the default is a mismatch between the browser, exported exercises and command-line renders. Use the same setting throughout and compare the actual canvases. Keep explicit Blocky, palette choices, the order in side-by-side comparisons and the original snapshot intact.

Before moving main, check that the checkout is clean, both refs still match their remote heads, the update is a fast-forward and the repo is private with no Pages or publishing workflow. Push without force. The portfolio is a public repo with automatic deployments. Stage its section in this private repo and test it against an isolated copy of the portfolio so the demo cannot go live with an unrelated push.

The registry and command-line renderer now share Round as their default. The checker, player and library already read the registry. I compared default, explicit Round, explicit Blocky and restored or unknown choices on the custom element, mounted player and canvas. One browser test had been setting Round to check for a change. It caught the new default, so it now switches to Blocky. The renderer test also compares a default PNG against explicit Round.

`npm run typecheck` passed, including 456 library moves and 435 originals. `npm test` passed 445/445, `npm run test:browser` passed 55/55, and `node cli/audit.mjs --strict --details` reported 456 clean, zero errors and zero warnings. The player is 112,528 bytes, 45,786 gzipped. Next run the unmodified timer against this clean commit, fast-forward private main and build the landing page.

The timer's own vendor script copied the player and 20 moves into scratch. All 76 mapped segments matched at 532 times each on phone-sized Round, desktop Blocky and phone-sized Round with reduced motion (1,596 comparisons altogether). Both refs were current and the main checkout clean. I fast-forwarded main from `e4175d9` to `c6b13d8` and verified the push. GitHub reported private, no Pages and no workflow on the branch.

Next make an offline front door using poses sampled from the actual moves. Risks include unreadable overlapping figures, movement for a reader who turned it off, shifts while a script or font loads and overspending on frames while the page is hidden. Keep the new drawing code out of the embeddable player. Check the exercise choices, pauses, angle changes, keyboard, touch and narrow screens.

### 13 December · The landing page plays its own examples

[Show the move](../pages/index.html) draws three real samples from a single solved movement. The two earlier poses get the flat colours. Six thumbnails, a timeline, a turnable camera and the live embed all use the same selection. The example uses the unmodified player and carries the selected angle into both the snippet and the full library. The six-move script includes the Desk Break notice.

I found and fixed an obscured thumbnail strip, an icon with the same ID as the copy button, an instruction over a lifted weight and a cropped skater silhouette. A direct download link opened the script as text in Chromium over `file://`. The page now uses the player’s source and a local Blob. The test saved it, put just the copied HTML beside it and played the correct bird dog at the dragged angle. I also tested the clipboard-denied path.

The frame sweep checked eight points in each example and a full turn in 30° increments at 320, 360, 880, 1280 and 2560 px. No sampled silhouette hit the side of the stage or the hint after the adjustments. The Chromium layout check recorded zero shifts or remote requests at 360 × 800, 768 × 768, 1280 × 840, 2560 × 1080 and 2560 × 1440. Firefox also loaded the examples with no network or horizontal scrolling. `npm run typecheck`, 445 Node tests and 58 browser tests passed. The new page code is separate from the classic script.

Next build the portfolio toy. A visitor will drag the hands of one dancer and see two others copy the pose. Keep each arm within reach, the feet planted and the rest of the page scrollable. Verify a keyboard-only path, including a way to pose the arms without dragging, and stop all background work on removal. Test the actual portfolio integration in scratch only.

### 13 December · The visitor leads three dancers

[Teach them a move](../pages/index.html#dance) uses the real Round renderer. Dragging a ring aims the middle dancer’s arm at the visitor’s finger. The hips rock over planted feet, the arms trade places and the two partners follow 105 and 210 ms later. Tap a hand for another pose or use the keyboard. Dance is opt-in. The clock stops offscreen, on pause and on removal. The toy has its own script and leaves the player and its size alone.

I inspected nine frames across the 1.72-second loop. On a separate sweep of 47 pairs of targets at 97 points each, including dragging past the edge, the centres of the hands met their targets to numerical precision and maximum ankle travel was 0.162 mm. The checker found no errors or warnings in the underlying step. The first hand test measured a spot on the skin, 25 mm from the centre of the hand. It now measures the ring’s actual target. The drag, tap, keyboard, reset, shuffle, offscreen pause and reduced-motion tests passed. I caught the section pushing the next one down when opening a direct link. After fixing the script order, Chromium reported no layout shifts or network requests on that link at 320, 360, 800, 1280 and 2560 px.

Type checking, 447 Node tests and 60 browser tests passed. Next fit the section into the portfolio. The public checkout deploys separately and its local branch is behind. Use a copy of upstream `da214ef` in scratch, keep the patch and a playable preview here, and test the host’s own build there. Check for accidental public links, a player global on the host page, layout shifts during lazy loading and animation continuing after unmount.

### 13 December · The portfolio stays private

The [offline preview](../pages/portfolio.html) uses the portfolio’s two typefaces, grain and layout. The [integration](../portfolio/README.md) adds a single section between Powder Lab and the smaller rooms. It reuses the site’s lazy window, colours and typography. The module brings just the engine it needs, registers no custom element and leaves the player and catalogue off the host’s global object. The patch also carries the Desk Break notice as a static file. I verified that file byte for byte after finding that the production build removed the notice from its scripts.

I applied the generated patch in a disposable copy of the public portfolio’s main at `da214ef`. Its `pnpm exec tsc --noEmit`, `pnpm test --maxWorkers=1` (215/215) and `pnpm run build` passed. The build reported a route test file, large chunks and module directives. The dancers’ own chunk was 37.03 kB gzipped. I served the production handler’s response and built files directly to an offline browser through request interception. No listener or deployment was needed. Requests from the host’s analytics were intercepted locally.

The real board fetched the toy only on approach. With a one-second delay, the section measured 793.59, 568.92 and 794.22 px both before and after mounting at 360 × 800, 1280 × 840 and 2560 × 1440. A small shift at the widest size came from Powder Lab, outside this section. Keyboard input, dancing and pausing worked. Chromium checked the isolated preview from 320 to 2560 px, with zero shifts or remote requests. Firefox loaded the landing page and preview, dragged a hand and played the dance at 320, 360, 1280 and 2560 px. The automated test applies the new files, compares the initial and edited poses pixel for pixel, unmounts while playing and mounts a fresh copy.

`npm run typecheck`, `npm test` (447/447), `npm run test:browser` (61/61) and `node cli/audit.mjs --strict --details` (456 clean, zero errors and zero warnings) passed. The new pages do not change the 112,528-byte player. Next verify the clean commit with the timer, then fast-forward private main after the same remote, privacy, workflow and working-tree checks used earlier. Leave the public portfolio checkout and the stretching page untouched.

### 13 December · Merged into private main

The unchanged stretching vendor script built `e8e1685` and copied 20 moves into scratch. All 1,596 timer comparisons matched across 76 segments, including reduced motion. The timer HTML, exercise data and vendor script match `5b26836e4`, still the most recent upstream change to the stretching folder. The laptop’s older checkout stayed untouched. Using the built files needs no install. A fresh checkout needs `npm ci` once for a vendor script that rebuilds Posable.

I fast-forwarded main from `c6b13d8` to `e8e1685` and verified the push. GitHub reported a private repository and Pages off. I opened the landing page and portfolio preview directly from the main checkout without installed dependencies. In offline Firefox I dragged a hand and ran the dance on both pages at 360 × 800, 1280 × 840, 2560 × 1080 and 2560 × 1440. All eight passed without remote requests or horizontal overflow. The public portfolio is still at `da214ef`. Its section is ready here privately. The project licence and any future publication are still Mike’s decisions.

This last update records the verified merge. Fast-forward the log alone under the same checks, then leave both checkouts clean.

## 14 December 2026 · Hip and shoulder flicker, dabs and turning

I reproduced the skater’s shoulder swaps in front view in the first commit, `25edfe2` (10 December), and in both named looks when Round and Blocky appeared in `c8016e4` that day. I instrumented the historical bundles’ draw lists and played their own moves. Each upper arm changed sides of the torso twice per cycle. The landing page arrived on 13 December in `6e42486`. The moves, look sources and classic player were identical between pre-landing `c6b13d8` and `ef25723`.

The old painter sorted whole parts by depth, including estimates at crossings. A slight change could move a whole thigh across the shorts. In a contrasting palette the right thigh covered 4%, 99%, 99% and 4% of a small square at the hip during the faint (Round at 2.04, 2.10, 2.16 and 2.26 seconds). Now it covers 5%, 3%, 4% and 8%. Both looks paint the attachment after its parent and clip it to a moving seam based on the projected joint and body depth. Seeking to a frame gives the same result from either direction.

- The new `node cli/audit-order.mjs funny-dramatic-faint` failed on `ef25723` with 109 swaps over 4,608 samples. The same check now finds zero. The full audit, run in batches by category and ID, found zero across 1,702,536 samples of all 456 moves in both looks, including presets that draw bodies and a 360° turn. The separate hand close-up has no sockets. The old baseline scan counted 26,769 changes between adjacent frames, including genuine turns. That count measures order changes, not visible defects.
- The [browser regression](../test/browser/looks.test.mjs) measures actual joint pixels in the faint, reverse warrior and skater, and checks for one gradual reveal across a turn. I reviewed before and after frames of those three, both dabs, disco point, the Carlton, side step and hold, and soft pyramid. To repeat a recording, run `node cli/render.mjs dance-dab --look both --before "$BASE" --out "$OUT/dab.mp4"` with a built checkout of `ef25723` and an output directory. Blocky is above Round and the old build is on the left.
- The [dab test](../test/dance.test.mjs) now checks the direction and slope of both arms, the face behind the bent forearm near the elbow and the head tilt on both sides. The previous checks let the forearm point away. This tests the intended pose explicitly. It cannot infer arbitrary choreography from prose.
- The hero already turned and uses the player. Both dance stages use the same camera control and the library’s Round renderer. The standalone portfolio module bundles those imports. I verified the generated patch against the cached board files and compared the isolated module and preview at the same turned pose. No public checkout or host was changed.

`npm run typecheck`, `npm test` (447) and `npm run test:browser` (64) passed. The strict move audit was clean at 15, 30, 60 and 120 Hz and at four substeps (283,128 samples). Strict Chromium playback drew 28,283 samples per look, with no static moves. The timer in scratch matched at 1,596 instants with its original data and again with freshly vendored data, plus 1,890 with the six optional mappings. The offline comparison still covers all 22 pairs.

Both pages worked from disk at 360 × 800, 1280 × 840, 2560 × 1080 and 2560 × 1440. I checked turning, posing after a turn, shuffle, dance, pause, reset and the portfolio link. Touch input used headless Chromium. A physical phone and live deployment remain untested. The [release notes](before-public-release.md) describe the 19-file static demo and the separate portfolio patch.

### 14 December · Published the demo and portfolio toy

The [demo](https://posable.thatmike1.dev/) serves the 19 files staged from `ccae586`. I checked every file over HTTPS against its local SHA-256 hash. GitHub reports that Posable is private with Pages off. The public [portfolio change](https://github.com/thatmike1/portfolio/commit/1c219534c3440efbc7c7ffe1469b504905556f4a) passed type checking, 215 tests and the production build. GitHub CI and Vercel completed successfully.

In headless Chromium I checked both live sites at 360 × 800, 1280 × 840, 2560 × 1080 and 2560 × 1440. I dragged the stage, moved a hand, played, paused and reset. The demo opened the move library from the selected angle and downloaded the sampler. I followed the live portfolio link at 360 px and verified all six choices and the 456-move count. The project licence and physical phone check remain open.
