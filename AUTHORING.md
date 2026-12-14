# Authoring moves for Posable

Turn a description into a move JSON file and check it in motion. Use Node 22 or later. Run `npm ci` once for the development tools. Contact sheets and videos use headless Chromium and videos also need FFmpeg with libx264. The built player works on its own.

For a first move, start with the [JSON example](#move-schema). To position one part precisely, [place the feet](#build-a-step-from-footprints), [aim a limb](#aim-a-hand-or-foot) or [place a palm](#rest-a-palm-on-the-waist). To check a draft, [measure the path](#measure-a-whole-move) and [read the diagnostics](#fixing-checker-diagnostics).

## Workflow

1. **Read the exercise cues and pick the variant.**
   Extract the movement cues that change what a person actually does. Check the starting posture, limb order, free-hand placement, planted contacts, bilateral symmetry and the angle that best shows the motion.
   *Done when:* you have a short pose list covering setup, each distinct phase, hold, return, and second side (if bilateral).

2. **Look for a move with the same starting position or grip.**
   Search all the exercises by name, equipment or movement cue. For example, `node cli/find.mjs "hands behind one knee"` returns the exercise ID with the matching instruction. Add `--json` for structured results. The [exercise library](pages/demo.html) has the same search.

   Copy a match with `node cli/find.mjs floor-lying/bird-dog --out .check/draft.json`. Use the full ID to distinguish it from `custom/bird-dog`. The command only writes a new file. Give a new move its own ID and name, keep any attribution and adapt each cue that differs.

3. **Write one move JSON file.**
   Store custom moves in `moves/custom/<id>.json`. Declare `contacts` for the feet, hands, knees or pelvis that stay planted, and `focus` on the active moving limbs so colour guides attention.
   *Done when:* every pose uses valid bones, stays under 170° rotation change per bone between neighbouring poses, and closes cleanly back to pose 0 (for loops).

4. **Run the check loop until green.**
   Set `id` to the move you’re checking. This example uses the custom bird dog.
   ```bash
   id=bird-dog
   node cli/check-move.mjs "moves/custom/$id.json" --strict --out ".check/$id.png"
   ```
   Read every diagnostic line **and open the contact sheet PNG**. Inspect both the primary view (every pose and the midpoint of each transition, including the loop return) and the secondary depth-check view. Fix errors and warnings and check for the wrong limb order, an arm crossing the face, a floating palm, a hunched spine or a hidden limb. Run the check again after a change.
   *Done when:* the command exits `0` (`[PASS]`), every declared contact reports acceptable slide and lift, and every tile in both views of the contact sheet reads cleanly as the described exercise without relying on text labels.

5. **Watch one cycle at normal speed.** Run `npm run build` then `node cli/render.mjs "moves/custom/$id.json" --look both --out ".check/$id.mp4"`. Check where the weight goes, that the intended joint actually moves, and that the return is as clear as the outward motion. Pause near a suspect transition with `--time 1.25 --out .check/detail.png`. A moving arm can hide a locked heel from the frozen-move check.

The JSON sheet report names both views in `schedule.primaryView` and `schedule.secondaryView`. A custom camera overrides the angle of the primary view. In a script, use `secondaryViewFor(defaultViewFor(solved), solved.move.camera)` to pick the same depth check.

For a draft based on an existing exercise, add `--before floor-lying/bird-dog` or the pathname of the previous JSON file. Use `--view auto --view side` together to compare both versions twice. Each pair shows the reference on the left, the draft on the right, at the same fraction of a cycle. The actual pose times can differ.

For a closer look, drop one JSON file on [the exercise library](pages/demo.html) or use **Open JSON**. The page reads the file locally. Choose **Poses and timing** to jump to a pose or a point along the path. A checker message with a time pauses the player there. Drag the figure or use **Turn the figure** to see a hidden hand. Opening invalid data keeps the last working preview. **Move data** saves a copy, including the Desk Break notice for an imported exercise.

### Check a shoulder or hip that pops

Run `node cli/audit-order.mjs funny-dramatic-faint` after building, or omit the ID to sweep the library (Node 22.15+). This replays both looks’ layer builders at every baked frame, through a full turn and at each preset that draws a body. The separate hand close-up draws only wrists and hands. A change in the order of a whole thigh and its shorts, or an upper arm and its shirt, fails the audit. Which part shows through the overlap can still change as the figure turns.

The audit records draw calls. It cannot see the resulting seam. The [browser checks](test/browser/looks.test.mjs) measure how much limb colour appears around a moving joint and during a turn. Compare the same frames in both looks when changing the cut. For a directional gesture, check the sign and slope of the wrist relative to its elbow as well as the elbow’s position. The [dab test](test/dance.test.mjs) checks the crossing point in front of the face on both sides.

## Move schema

```json
{
  "id": "standing-side-stretch",
  "name": "Standing side stretch",
  "view": "front",
  "beat": 1.1,
  "loop": true,
  "definingPose": 1,
  "contacts": ["footL", "footR"],
  "focus": ["armL"],
  "poses": [
    { "label": "Setup", "leg": [0, 0, 10] },
    { "label": "Reach right", "leg": [0, 0, 10], "spine": [0, 0, 18], "armL": [0, 70, 166], "elbowL": [-26, 0, 0], "hold": 1.0 }
  ]
}
```

- `view` can be `"full"` (slightly turned), `"front"`, `"three-quarter"`, `"side"`, `"floor"`, `"overhead"`, `"upper"`, `"head"`, `"hands"`, `"feet"` or `"focus"`. Use `floor` for height above the mat and `overhead` for side-to-side travel. The feet close-up fits both shoes and the lower shins throughout the exercise. Check the full pose too, especially whether the knees stay still.
- Use `head` to show a nod or tilt with the shoulders as a reference. Use `upper` when you need both hands in the shot. Each of these views fits the entire path once, at the figure's actual height, so a change of weight stays visible.
- Use `"view": "focus"` to fit the highlighted parts throughout the move. Highlighting `"hips"` includes a little torso and thigh for context. Highlighting a hand includes a weight it holds. Check the close-up beside the full motion with `node cli/render.mjs standing-pelvic-tilt --view auto --view focus --out .check/tilt.mp4`. As a player override, `focus` zooms in from the move's own angle.
- For a pose that hides the working limb, keep the framing of a view and set its starting angle with `"camera": { "azimDeg": -68, "elevDeg": 26 }`. Zero azimuth faces the figure, positive goes toward its left and negative toward its right. Positive elevation looks down. Stay strictly between −90° and 90°. The first row of the contact sheet uses this angle, the second checks depth from another view.
- `beat` sets the positive number of seconds between poses. A pose's `hold` adds a pause in seconds. Author one short cycle. The solver keeps the exact time of each pose, waypoint and hold boundary. It spaces frames evenly between them, targeting 30 Hz. Use `frame.time` or `sampleAt(seconds)` for playback. A bake stores each frame in memory and defaults to at most 18,001 frames (about ten minutes at 30 Hz). For longer sessions use an external clock, or explicitly set `solveMove(move, { maxFrames })`.
- `transition` on a pose replaces the beat for the trip to the next pose, after any hold. Use `via` for intermediate poses when a straight path would cut through the body. For example, `"transition": 2, "via": [{"label": "Feet down", "leg": [-87,0,0], "knee": [87,0,0]}]` puts both feet down halfway through a two-second leg switch. Waypoints are full poses with the usual defaults. They divide the transition evenly and can change contacts, focus and curve. A waypoint without `focus` uses the move’s default. When only the left hand is working, put `"focus": ["handL"]` on the waypoints as well as both ends of the reach. Put holds and timing on numbered poses. The sheet includes waypoints and their midpoints. Adding them leaves the pose numbers in timer ranges and player controls alone. Give a waypoint a `label` if you want its own cue during playback. For an unnamed one the player shows the nearest cue.
- `loop`: `true` by default (solver returns smoothly to pose 0). Set `"loop": false` for one-shot motions.
- `curve`: how the figure travels between poses. `"ease"` (default) eases in and out of every pose, so a path through several poses turns sharp corners; `"smooth"` (alias `"arc"`) runs one curve through all the poses, so a circle drawn as four poses comes out round instead of as a diamond of V shapes. Use `"smooth"` for every circling move (neck, shoulder, arm, wrist, ankle, hip, torso circles). `"linear"` is constant speed. Set it on a pose to change the segment leaving that pose. A smooth path slows to rest at each hold and at both ends of a one-shot. It passes through other poses without pausing.
- `seated: true` puts the pelvis on a 45 cm chair. `support` can set the seat directly to `"chair"`, `"stool"` (backless) or `"couch"` (a wider cushion). For a standing exercise facing a chair, use `"support": "chair-back"`. The chair faces the same way as the hips in pose 0 and moves to one side if only one hand holds it, even just on a waypoint. For a chair within reach with both arms free, omit hand contacts and move the figure to one side with `pos`, as in `single-leg-balance`.
- Include `"supportHandL"` and/or `"supportHandR"` in `contacts` to brace the palms. The first contact sets the wrist position over the seat or the 1.05 m rail. Put the hands within reach and aim the fingers. The solver flattens the palms and holds them through each braced segment.
- For a wall press, use `"support": "wall"`. The wall stands 54 cm forward of the origin along the first pose's heading. It spans 96 cm and stands 1.8 m high. The first braced pose sets the wrist height and spacing. Fingers point up. Try `{"support":"wall","contacts":["footL","footR","supportHandL","supportHandR"],"poses":[{"arm":[-66,0,0],"elbow":[-43,0,0]},{"spine":[20,0,0],"arm":[-76,0,0],"elbow":[-76,0,0]}]}` in side view.
- Set `contacts` on the whole move or override it on one pose. A pose's list replaces the whole list. The solver holds `"footL"`, `"footR"`, `"handL"` and `"handR"` on the floor with inverse kinematics. For `"kneeL"`, `"kneeR"` and `"hips"`, the pose itself has to bring them down. The checker measures their height and slide. A grounded, declared knee can roll from the front to the side of the shin. The joint centre stays in place as the contact surface turns. In bird dog the planted hand and knee change with the side.
- When you omit `contacts`, hands and feet can settle automatically. A moving foot releases as the leg lifts or spreads. A seated shoe can slide along the floor without moving the chair. A standing jump with `lift` releases automatic plants. Use `"contacts": []` to take full control of free limbs, or name the supporting foot during a deliberate one-legged balance. Declared contacts take priority, including during a lift.
- For sitting on the floor use `"contacts": ["hips"]` and leave out `seated`. Check the heels and fingers too. If they reach the floor first, the pelvis can hang in the air. When the figure sits on a chair, stool or couch, `"hips"` checks the seat height and footprint. Remove it during a lift.
- Use `"footPivotL"` or `"footPivotR"` **instead of** the fixed foot on that side for a heel raise, toe raise or rock. They keep the supporting edge of the shoe on the floor while the ankle moves. A two-pose toe raise can be as short as `{"contacts":["footPivotL","footPivotR"],"focus":["footL","footR"],"poses":[{},{"foot":[-30,0,0]}]}`. Inspect the toe and heel separately. A `motion-locked` warning means different poses produced less than 5 mm of movement at every body surface sample.
- For a **turn** that changes the foot's heading, name the centre of one edge instead. `"heelL"` and `"heelR"` let the toes sweep around a stationary heel. `"toeL"` and `"toeR"` let the heel swing around the ball of the foot. For example, `{"contacts":["heelL","heelR"],"poses":[{},{"leg":[0,54,0],"foot":[-16,0,0]}]}` turns both legs out and lifts the toes. The solver keeps the named edge level and limits tilt to keep the opposite end above the floor. Use just one contact per shoe and repeat it through the turn, including any waypoints. The checker measures the same edge centres as `measure(frame).points`.
- For a plank, plant the hands and feet together. When a foot takes the weight, its knee can leave the mat without dragging the pelvis. Include the knee too if it must stay down. See `plank-full` in [yoga.json](moves/desk-break/yoga.json) for the transfer, and `knee-plank` in [floor-lying.json](moves/desk-break/floor-lying.json) for support on the forearms.
- `focus`: array of bone/limb names highlighted in accent colour (`"armL"`, `"armR"`, `"legL"`, `"legR"`, `"footL"`, `"handR"`, `"arms"`, `"legs"`, `"torso"`, `"hips"`, `"spine"`, `"neck"`). Can be set at move level or per pose.
- `definingPose`: 0-based index shown when paused under `prefers-reduced-motion`.

### Showing a jump

For a fixed height above the floor, use `lift` in metres. To show a tuck or turn in the air, put `"airborne": true` on one or more poses or waypoints **between** takeoff and landing. See the [tuck jump](examples/tuck-jump.json). Start on the ground. A loop can land on pose 0. Put the horizontal position, foot contacts and any pauses on the ground poses. Leave `pos`, `lift`, `hold` and planted contacts off the airborne poses. They release the move's normal contacts until landing.

The length of the flight sets its height. With equally high endpoints a 0.4 second flight gives a rise of about 20 cm. The drawing's weighted balance point follows one parabola through all the airborne poses and moves horizontally at constant speed. Changing the shape in the air moves the hips around that point. This simple estimate belongs to this figure. It cannot assess how a person would balance or land.

Check `measure(frame).points.balance`, `airborne` and `lowestY` across the jump. The checker reports a flight that goes more than 1 mm below the floor. Try a longer flight, bend the legs or delay straightening. When a move uses `airborne`, the solver samples each pose, waypoint and contact time exactly and checks at least one intermediate frame on each airborne span. Use `frame.time` or `solved.sampleAt(seconds)` since the spacing can vary slightly.

### Drawing a circle

Check the wrist path from the side. With `arm: [x, 0, 90]` the straight arm lies along X. Changing `x` mostly twists it in place. In [arm-circles-small](moves/desk-break/neck-shoulders-arms.json) the arm changes tilt and twist together through eight poses. The wrist traces a circle about 22 cm across in both height and depth. Use `measure(frame).points` to subtract the shoulder position from the wrist position, especially if the body is moving too.

### Showing a finger movement

Use the [finger glides](moves/custom/tendon-glides.json) as a starting point. `handL` and `handR` still turn the wrists. On a pose, `fingersL` or `fingersR` adds a detailed hand to that side for the whole move. `fingers` sets both. By default the four fingers bend together and the thumb follows the curl. Omitted shapes return to open. Use `"view": "hands"` for a close-up of the detailed sides. This view keeps the wrists in frame and fades the forearms toward the elbows. Switch to a full view to check the arms.

Use `"open"`, `"hook"`, `"tabletop"`, `"straight-fist"`, `"fist"` or a custom triple of bends in degrees from the big knuckle to the tip. The accepted ranges are 0–100, 0–115 and 0–90. For example, `"fingersL": [0, 96, 65]` curls the two outer joints. The checker measures finger speed and floor penetration. The [hand tests](test/hands.test.mjs) show how to measure a fingertip with `handGeometry(frame.fk, side, frame.fingers[side])`.

To move fingers separately, give the hand an object. `all` sets the starting shape (default `"open"`). Override `index`, `middle`, `ring` or `little` with any named shape or angle triple. `thumb` moves the thumb across the palm from 0 to 1. Omit it to follow `all`. For example, `"fingersR": {"all":"fist","index":"open"}` points the index finger. `"fingersL": {"little":"hook","thumb":0.4}` leaves the other fingers straight. See the [finger roll](examples/finger-roll.json) for a complete sequence.

`measure(frame).points.indexL` is the centre of the left fingertip in world metres. Other detailed fingertips follow the same naming rule, including `thumbR`. The checker also prints them when given `--pose` or `--time`.

### Holding a weight, a band or a ball

See the [strength moves](moves/strength/hammer-curl.json) for examples. Add `equipment` to the move. Try this short pull-apart in the [library](pages/demo.html) as a local JSON file.

```json
{
  "equipment": "band",
  "view": "upper",
  "contacts": ["footL", "footR"],
  "poses": [
    { "arm": [-87, 0, -2], "elbow": [-4, 0, 0] },
    { "arm": [-87, 0, 66], "elbow": [-4, 0, 0], "hold": 0.6 }
  ]
}
```

- `"band"` draws a straight band between both fists. `"dumbbells"` puts a weight in each hand. Both follow the settled wrists, including on a seek between frames. The handle runs across the palm along the local X axis. Turn the forearm with the elbow's Y angle. A grip is supplied unless you specify a finger shape.
- `"dumbbell"` and `"mouse"` put a single object in the right hand. Use `"prop": "handL"` on each pose and waypoint for the left. A mouse needs explicit fingers if you want to show the release.
- `"ball"` centres a 21 cm ball between the palms. Aim the palms at one another, 21 cm apart. Use `"prop": "handR"` or `"handL"` to carry it on one palm. `"hands"` restores the two-hand grip.
- To release a single object, give its next pose a world position in metres, e.g. `"prop": [0.4, 0.105, 0.6]` for a ball on the floor. Set `transition` on the releasing pose. A drop of height `h` from rest takes `Math.sqrt(2 * h / 9.81)` seconds. A longer transition tosses the object upward first. Repeat the coordinates to keep it there. `propRot` sets its world orientation in degrees at a world position. Two world positions interpolate in a straight line. A new hand placement interpolates from the last position. For a pickup, bring the hand to the object before changing the grip.

The player draws the equipment from the pose. It doesn't simulate external forces or bend the elbows to fit a grip. Choose an angle that separates the two weights. In a custom look use `frame.props`. The authoring points are `prop` for one object, `propL` and `propR` for two weights or the two ends of a band. The band's `prop` is its midpoint. Run `--track propL,propR` to measure how far the ends spread. Without `equipment`, legacy prop fields have no effect.

## Skeleton & angle reference

Axes are right-handed figure space: **`+X` = figure's left, `+Y` = up, `+Z` = forward**.
Every rotation `[x, y, z]` is in degrees, applied **Y first (twist), then Z (sideways), then X (forward/back)**.
At `[0, 0, 0]` the figure stands straight facing `+Z` with arms hanging down.

- **Bones (15):** `hips` (root), `spine`, `neck`, `armL/R`, `elbowL/R`, `handL/R`, `legL/R`, `kneeL/R`, `footL/R`.
- **Mirroring:** write `"arm"`, `"elbow"`, `"hand"`, `"leg"`, `"knee"`, `"foot"` (without `L`/`R`) to set both sides symmetrically. Write `armR`/`legR` using the **same left-side sign convention** — the solver mirrors `Y` and `Z` automatically for right-side bones, and a specific `L`/`R` entry overrides the paired entry.
- `pos` or `"hips.pos"` moves the root in metres. Only the shoulder and neck joints may slide relative to the body. `"arm.pos"`, `"armL.pos"` and `"armR.pos"` allow up to 7 cm of total travel from rest. `"neck.pos"` allows 4.5 cm. The right side mirrors X for offsets. For example, `"arm.pos": [0, 0, 0.05]` brings both shoulders 5 cm forward. Keep rotations and offsets together, directly on the pose or together inside `bones`. Put `hold`, `contacts`, `pos` and other pose options outside `bones`.
- **Rest defaults:** unset arms default to `arm [0, 0, 6]`, `elbow [-6, 0, 0]`. Set `"restPose": "zero"` to disable defaults.
- A free arm can bend or turn to clear the body. The solver spreads that change across neighbouring frames, keeping a hold still. A planted hand stays on its support. When a grip matters, pose it explicitly. Inspect `solved.armCorrection` for the largest resulting wrist displacement, in metres, with its time and side. If the solver is moving the hand away from the intended target, add a `via` pose with the elbow clear of the obstacle.
- **Grounding.** The solver brings the lowest point to the floor or the pelvis to the seat, then uses two-bone IK to hold planted contacts without stretching bones. Use `"lift"` in metres for a jump or to lift the hips off a seat. Use `"pos": [x, 0, z]` for horizontal weight shifts. The pelvis can move forward while lifted. A resting pelvis stays anchored on the seat.

## Measure a whole move

Check the action the cue describes. A heel can stay planted without the toes ever lifting. Hands can miss their target even when every joint stays within its limits.

```bash
node cli/check-move.mjs toe-raise --no-sheet --track heelL --track toeL
node cli/check-move.mjs seated-cat-cow --no-sheet --track palmL,kneeL --track palmL,legL,kneeL
node cli/check-move.mjs open-close-swings --no-sheet --track elbowL,handL,elbowR,handR
```

With one name, the checker prints world coordinates and drift from the first frame. With two, it subtracts the reference point at each sample. Three names measure from the nearest point on a segment, such as the thigh from hip to knee. Distance to the joint centre includes the thickness of the leg. Inspect the height and sideways offset too. The path length adds up the travel in the same coordinates.

Four names measure the shortest distance between two moving segments. The example uses the two forearms from elbow to wrist. Their closest points can be partway along both bones. Use `trackGap(solved.frames, ['elbowL', 'handL'], ['elbowR', 'handR']).distance.min` from `posable/author` to find the tightest crossing and its time. This measures the gap between centre lines, including any thickness of the two limbs.

The text uses centimetres. Add `--json` for `tracks` in metres with the time of each extreme in seconds. Use `--time` to see that frame. The default check fails on errors. Add `--strict` to fail on warnings too. Taking measurements adds no automatic limits.

In an ES module, `import { trackPoint } from 'posable/author'`. Use `trackPoint(solved.frames, 'palmL', ['legL', 'kneeL']).distance.max` for the farthest separation and when it occurs. Pass a slice of the frames to check a single hold. Any point listed by `--pose 0 --json` under `sample.points` works, including fingertips on a detailed hand.

### Check the motion between stored frames

`node cli/check-move.mjs upward-salute-gentle --substeps 4 --track palmL --no-sheet --strict --json` also examines the quarter, half and three-quarter points of each interval. This is useful for a fast turn or a narrow gap. The checker, tracks and foot measurements use the same samples. Each timed diagnostic includes the unrounded time in seconds. Reuse it with `--time` to see what the checker saw.

`--fps 60` asks the solver to bake at a different rate, which can change how a foot plants. `--substeps` keeps the bake and samples the player’s path. The default CLI check uses one step per interval. Finer checks cost time and memory, and a sampled check can still miss a very short overlap. The step sizes in the report refer to the samples you chose.

```js
import { checkSolvedMove } from 'posable';
import { playbackFrames, trackPoint } from 'posable/author';

const frames = playbackFrames(solved, { substeps: 4 });
const report = checkSolvedMove({ ...solved, frames });
const height = trackPoint(frames, 'palmL').y.max;
```

`playbackFrames(solved)` defaults to four steps and shares the original stored frames. Treat the results as read-only. The frame budget is 18,001 samples per move unless you supply a different `maxFrames` in code.

### Check what stays on the floor

```bash
node cli/check-move.mjs funny-moonwalk --no-sheet --footwork
node cli/audit.mjs --footwork --strict
```

`--footwork` measures what the solved shoes do, including automatic contacts and free steps. For a standing exercise, look for a stationary shoe under the figure while the other one travels. If both shoes move along the ground, check a side view. A deliberate slide is fine. For a step, shift the weight first, plant the support foot and lift the other shoe on a waypoint before it lands. The [moonwalk](moves/desk-break/funny.json) shows about 80 cm of travel on each side.

Use `trackFeet(solved.frames)` from `posable/author` or read `footwork` in the JSON report. All lengths are metres and times are seconds. The observations never change the checker verdict.

- `footL` and `footR` each have `maxLift` and a list of `contacts` with `start`, `end` and `travel`. A contact runs while some part of the shoe is within 6 mm of the floor. Travel adds the horizontal step of the least moving sole sample that touches on both frames, including heel and toe midpoints. A pivot can stay put. Out and back both count. Each run stops at a lift or the end of the supplied frames. `maxSlide` is the run with the most travel, or `null`.
- `offFloor` counts samples with neither shoe down. `maxGap` records the largest horizontal distance of the figure’s approximate balance point outside the area spanned by the touching shoe samples. It is zero inside that area and `null` if both feet stay off the ground. It ignores other supports, carried loads and momentum. Use it to find a frame worth watching on a standing move, especially a hold.

## Build a step from footprints

Use `placeFeet` to get ordinary pose data for both legs and the hips. Start with one foot planted, shift the hips toward it and take the other foot through the air. This example taps the left toes out to the side and comes back. Run it as an ES module in the checkout after `npm run build`.

```js
import { placeFeet } from 'posable/author';

const left = { x: 0.11, z: 0.013, yaw: 4 };
const right = { x: -0.11, z: 0.013, yaw: -4 };
const step = (x, footL = left) => placeFeet({ footL, footR: right, x, z: 0, bend: 16 });
const stand = step(0), shift = step(-0.075);
const up = step(-0.11, { ...left, x: 0.25, lift: 0.065 });
const tap = step(-0.06, { ...left, x: 0.43, pitch: 25 });
console.log(JSON.stringify({
  name: 'Left toe tap', curve: 'smooth', focus: ['legL'],
  poses: [{ ...stand, via: [shift, up] }, { ...tap, hold: 0.3, via: [up, shift] }],
}));
```

- A footprint's `x` and `z` locate the ankle over a flat sole in world metres. Positive X is the figure’s left, positive Z is forward. `yaw` turns the toes in degrees. Positive yaw turns either shoe toward positive X. `kneeYaw` guides the knee and defaults to the shoe’s yaw.
- Positive `pitch` raises the heel, negative raises the toes. The pivot stays in the same place. A foot's `lift` raises the bottom of the shoe in metres and removes its contact. Keep one or both shoes down. Omitted foot fields default to zero except `x`, which is required, and `kneeYaw`.
- Top-level `x` and `z` move the hips. They default to the centre of the grounded footprints. `hips` tilts the pelvis in local degrees. `bend` sets the straighter knee's angle (15° by default). The other knee bends to fit. The solver can soften straight knees a little more.
- The result includes the ground contacts, root position, hip rotation and six leg angles. Add arm positions, labels or holds as needed. A foot that cannot reach the target throws a `RangeError`. Always check the saved move and its transitions with `--footwork`. Reachable poses can still go through the body or exceed a joint limit.

## Aim a hand or foot

Measure the current version first. After building, `node cli/check-move.mjs bird-dog --time 2.71 --no-sheet --json` gives the pose times and a `sample` with the right hand and left knee planted. Use `--pose 2` to inspect the third pose, or replace the id with a JSON filename. Leave off `--no-sheet` to mark the requested sample in both views. The indices on the sheet match `poses` and the timer. A label such as `[0] via [1]` means `poses[0].via[1]`. Use `node cli/check-move.mjs upward-salute-gentle --pose 0 --via 1` or `node cli/render.mjs upward-salute-gentle --pose 0 --via 1 --out .check/arms.png` to see it. Both indices start at zero. The same selection works on the last pose’s return path.

Start from the solved pose so the shoulder or hip is at the right height. Give `aimLimb` a target and a point for the elbow or knee to bend toward. Both use world metres. This example places the left palm face down at table height, then makes the same reach on the right. Run it as an ES module in the checkout after `npm run build`.

```js
import { normalizeMove, solveMove } from 'posable';
import { aimLimb, measure, mirrorPose } from 'posable/author';

const solve = pose => solveMove(normalizeMove({ contacts: [], poses: [pose] })).frames[0];
const base = { leg: [0, 0, 3] };
const reach = aimLimb(solve(base).fk, {
  end: 'handL', target: [0.24, 1.05, 0.36], bendToward: [0.34, 1.1, -0.05],
  rotation: [-90, 0, 0], marker: [0, -0.06, -0.025],
});
if (!reach.ok) throw new Error(`Need ${reach.distance} m. Reach is ${reach.min} to ${reach.max} m`);
const left = { ...base, ...reach.angles };
const right = mirrorPose(left);
console.log(measure(solve(left)).points.palmL, measure(solve(right)).points.palmR);
console.log(JSON.stringify({ poses: [base, left, base, right] }));
```

The palms land at `[0.24, 1.05, 0.36]` and `[-0.24, 1.05, 0.36]` to floating-point precision. Save the poses as JSON. The helper also accepts `footL` or `footR` as the end. Use `rotation` for the end's world orientation in degrees and `marker` for a local point on that bone. Omit both to aim the wrist or ankle with a straight hand or foot. To extend the forearm's line 5.5 cm into the hand, use `along: 0.055` instead.

The elbow or knee guide must sit off the line from shoulder or hip to target. The result gives the middle joint in metres and the three angles to merge into the pose (inside `bones` if used). A geometric reach can still violate a joint limit or collide with the torso. Solve and check the whole move again after editing.

`measure(frame)` includes joint positions, the head centre, both palms, midpoints of the heel and toe edges, each bone's lowest surface sample (`lowestY`) and contacts. `pointOn(frame.fk, bone, local)` measures any other local point. `mirrorPose` copies the data and swaps the sides, including contacts, focus, finger shapes and waypoints. Update labels that name a side and remember to mirror any contacts or focus set on the whole move.

## Rest a palm on the waist

Use `aimPalm` when you know what the hand should touch. It finds a position for the elbow and shares the twist between the forearm and wrist.

```js
import { normalizeMove, solveMove } from 'posable';
import { aimPalm, measure, pointOn } from 'posable/author';

const solve = pose => solveMove(normalizeMove({ contacts: [], poses: [pose] })).frames[0];
const base = { leg: [0, 0, 3] };
const { fk } = solve(base);
const target = pointOn(fk, 'hips', [0.168, 0.041, 0.018]);
const reach = aimPalm(fk, {
  end: 'handL', target,
  palmNormal: [-1, 0, 0], fingerDirection: [0, -0.8, 0.6],
  bendToward: pointOn(fk, 'hips', [0.41, 0.2, -0.08]),
});
if (!reach.ok) throw new Error(reach.reason);
const onHip = { ...base, ...reach.angles };
console.log(target, measure(solve(onHip)).points.palmL);
console.log(JSON.stringify(onHip));
```

- `target` is the palm centre in world metres. `palmNormal` points **from the palm toward the surface**. Use `[0, -1, 0]` on a table or `[0, 0, 1]` on a wall in front of the figure. `fingerDirection` points from the wrist toward the fingers. Both directions use world axes. The helper projects the finger direction onto the palm plane. Give two nonzero directions that aren't parallel.
- The optional `bendToward` is a world point for the elbow. Omit it to use the current elbow. For a straight arm the helper uses the arm's rotation to choose a bend plane. For `handR`, give the actual right-side target and directions. The returned angles already follow the move's mirroring convention.
- An `out-of-reach` result includes the required shoulder-to-wrist `distance` and the reachable `min` and `max`. Move the shoulder or the target. For `joint-limits` or `obstruction`, try turning the palm or changing the pose. The search samples possible grips and can miss a narrow solution.
- This checks one pose against the joint limits, body, other arm and floor. It cannot see furniture, equipment, detailed fingers or the path to the next pose. Solve and check the whole move and measure the final contact.

## Verified starting angles (left-side convention)

| Target posture | Values |
|---|---|
| Arm forward / overhead / back | `arm [-90, 0, 0]` / `[-165, 0, 8]` / `[35, 0, 0]` |
| Arm out to side (T) | `arm [0, 0, 88]` |
| Arm overhead curving gently inward | `arm [0, 70, 166]`, `elbow [-26, 0, 0]` |
| Hand on hip | `arm [0, -86, 46]`, `elbow [-92, 0, 0]` |
| Goalpost / W shape | `arm [0, 90, 88]`, `elbow [-90, 0, 0]` |
| Elbow bend 90° forward | `elbow [-90, 0, 0]` (negative `X` flexes) |
| Flat palm on mat (with arm straight down) | `hand [-75, 0, 0]` |
| Spine forward / back / bend right / twist left | `spine [30, 0, 0]` / `[-20, 0, 0]` / `[0, 0, 20]` / `[0, 45, 0]` |
| Neck nod down / look up / tilt right / turn left | `neck [28, 0, 0]` / `[-25, 0, 0]` / `[0, 0, 22]` / `[0, 50, 0]` |
| Standing shoulder-width stance | `leg [0, 0, 9]` |
| Thigh forward 90° + bent shin | `leg [-90, 0, 0]`, `knee [90, 0, 0]` (positive `X` bends knee) |
| Seated on chair (`"seated": true`), soles flat | `leg [-87.26, 0, 4]`, `knee [87.26, 0, 0]`, `foot [0, -4, 0]` |
| Sitting cross-legged (`"contacts": ["hips"]`) | Start with the first pose of `floor-cross-legged-twist` in [floor-seated.json](moves/desk-break/floor-seated.json). Keep its six leg, knee and foot angles while moving the upper body. Both feet are flat on their outer edges. The right ankle is in front of the left. |
| Lying on back, knees bent, feet flat (`"view": "floor"`) | `hips [-90, 0, 0]`, `leg [-44.4, 0, 0]`, `knee [96, 0, 0]`, `foot [38.4, 0, 0]`. For a wider stance use `leg [-44.5, 0, 4]` and `foot [38.4, -2.9, 2.8]` |
| All fours, hands and knees both down (`"view": "floor"`) | `hips [73.4, 0, 0]`, `spine [8, 0, 0]`, `leg [-73.4, 0, 0]`, `knee [90, 0, 0]`, `foot [75, 0, 0]`, `arm [-81.4, 0, 0]`, `elbow [-4, 0, 0]`, `hand [-76, 0, 0]`. With another spine angle keep thighs and arms vertical (`leg = -hips`, `arm = -(hips + spine)`) and retune `hips` until hands and knees touch together |
| Lying on back, arms resting beside the body | `arm [10.5, 0, 14]`, `elbow [-6.5, 0, 0]`. For arms out to the sides use `arm [26, 0, 63]`, `elbow [-11.5, 0, 0]`. Add both hands to `contacts` to hold them on the mat even when the elbows touch down. |
| Lying face down, arms by the sides | `hips [90,0,0]`, `spine [-8,0,0]`, `neck [1,0,0]`, `leg [-1.9,0,4]`, `knee [2.1,0,0]`, `foot [62.8,0,0]`, `arm [-1.3,0,10]`, `elbow [-2,0,0]`, `hand [12,0,0]`. Use `"contacts": ["hips","handL","handR"]`. For arms out in front see `prone-opposite-lift`. For a supported chest lift compare the elbows in `sphinx` and `gentle-cobra`. |
| Feet: toes pointed / toes pulled up | `foot [40, 0, 0]` / `foot [-25, 0, 0]` |

## Fixing checker diagnostics

- **`joint-limit`**: keep elbow `x` in `[-155, 12]` and knee `x` in `[-12, 160]` (elbows bend negative, knees bend positive). Check left/right mirroring when a side bends the wrong way.
- **`contact-slide` / `contact-lift`**: verify the point listed in `contacts` actually reaches its surface in that pose, and remove a limb from a pose's `contacts` array before lifting it.
- **`support-miss`** means a palm or the pelvis lands outside the supporting surface. Check the root position, starting arm angle, elbow bend and support width. A `contact-lift` on a braced hand means it cannot reach the surface. Check the pose in profile. `supportContact(supportSurface(solved.move), point)` measures two coordinates along the surface, the signed gap (positive in free space) and the distance beyond the edge. All four values are in metres.
- **`grip-miss`** means the palms are too close together or too far apart for the ball. **`equipment-collision`** checks for a weight, band or other object clipping the head, torso, pelvis or legs, or the two weights overlapping. **`equipment-penetration`** catches the floor and wall. The checks use approximate volumes. Inspect the reported time and check the grip and clearance from the side.
- **`wall-penetration`** means part of the figure goes through the wall. Move the stance back or reduce the lean. Check the head and toes even if the palms stay planted.
- **`contact-hover`**: a hand or knee placed to bear weight (knee under a hanging thigh, hand under low shoulders on a straight-down forearm, arm lying beside a body that lies down) is parked 1.5 to 13 cm above the floor. Retune the pose so it touches and add it to `contacts`, or lift it clearly.
- **`self-collision`**: an arm stays more than 2.5 cm inside the head, torso or legs even after the solver's push-out (usually a planted hand, which the push-out leaves alone), or a foot reaches into the chest or head. Move the hand to the near surface of what it touches.
- **`limb-crossing`** means the two arms or the two legs overlap in 3D. The checker compares thin cylinders with rounded ends inside each limb, including the palms and shoes. This leaves room for a deliberate touch. It reports the deepest overlap for each pair, the two bones, their centre line gap and the time. Inspect that frame from a second angle. If the end poses look right, add a `via` pose that takes one limb around the other. See [the crossing tests](test/limb-crossing.test.mjs).
- **`floor-penetration`**: for `seated: true`, bend `leg` and `knee` so feet land at `y = 0` rather than hanging below the floor.
- **`sudden-jump`** means a joint turns faster than 55° per 1/30 second. Check the duration and the direction of the turn. Near 180°, give the solver an intermediate pose so it takes the intended arc. For example, lift the arm out to the side before reaching overhead.
- **`path-jump`** flags a change in a joint's velocity greater than 3.6 m/s from one baked step to the next, including across a loop. A foot can snap sideways even when each joint turns only a little. Watch just before and after the timestamp. Check which contacts are planted there and guide the free limb through a `via` pose if needed. The report gives the largest step in centimetres and the largest velocity change in m/s.
- **`arm-detour`** means keeping the arm clear moved the wrist more than 27 cm from the authored path. Check which side of the body the arm travels on. Set the elbow and shoulder angles explicitly. The report gives the largest correction in centimetres even for smaller changes.
- **Depth illusion on contact sheet**: always read all the depth checks. If a limb hides behind the torso or reaches backward when it should reach forward, adjust the sign of `X` or `Z` and switch `view` to `"three-quarter"` or `"floor"`.


## Editing imported moves

Keep durable local edits in `moves/desk-break-overrides.json` under the exact upstream id. A `poses` array replaces the whole sequence. To keep upstream edits to other fields, use `"poseChanges": {"all": {"arm": [10, 0, 14]}, "1": {"armL": null}}`. The importer applies `all` first, then zero-based pose numbers. A null edit removes a field.

In the override file only, a replacement `poses` list can reuse an earlier pose or its outgoing path.

- `{"copy": 0}` repeats the entire first pose.
- `{"mirror": 1, "label": "Right foot up", "hold": 2, "via": null}` swaps sides on pose 1, including contacts and focus. It also changes the label and hold, and removes the outgoing path. Omit `"via": null` to mirror the path too.
- `"via": {"reverse": 0}` retraces the waypoints that follow pose 0. If the outward movement goes through a weight shift and a foot lift, the return goes through the foot lift and then the weight shift. Set the endpoints and timing separately.

The importer resolves references first, then applies `poseChanges`. The output is ordinary move JSON. Use `mirrorPose` directly when writing custom moves.

After an edit, run `npm run import:desk-break`, then `npm test`. The first command applies your edits to the saved originals. The second rebuilds the demo catalog and checks that every generated file matches a fresh import. No other checkout is required.

The saved source contains the original poses, timings and English text used by the importer, taken from [Desk Break at 8d475aa](https://github.com/shlomorsh/desk-break/tree/8d475aa476b2c0e9ec6d09d8558faf17161e19ef/library/exercises). It is only used for development.

To try an upstream update, run `node cli/import-desk-break.mjs /path/to/desk-break --out .check/import` and inspect the diff. Omit `--out` to refresh both the saved source and generated moves. This requires an upstream exercise for every local edit. If the source changes, update the revision here and check the attribution.
