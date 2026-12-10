# Authoring moves for Figure Player

Use this guide when turning a written exercise description into a verified `move` JSON file.

## Workflow

1. **Read the exercise cues and pick the variant.**
   Extract the movement cues that change what a person actually does: starting posture, limb order, free-hand placement, planted contacts, bilateral symmetry, and camera angle (`front`, `three-quarter`, `side`, `floor`, `upper`, `head`).
   *Done when:* you have a short pose list covering setup, each distinct phase, hold, return, and second side (if bilateral).

2. **Check the imported Desk Break catalog first.**
   Search `moves/desk-break/catalog.json` for a close match. Reuse its base angles when the posture matches, then adapt every cue that differs from the target description.

3. **Write one move JSON file.**
   Store custom moves in `moves/custom/<id>.json`. Declare `contacts` explicitly for every foot, hand, or knee that stays planted on the floor, and declare `focus` on the active moving limb(s) so colour guides attention.
   *Done when:* every pose uses valid bones, stays under 170° rotation change per bone between neighbouring poses, and closes cleanly back to pose 0 (for loops).

4. **Run the check loop until green.**
   ```bash
   node cli/check-move.mjs moves/custom/<id>.json --out .check/<id>.png
   ```
   Read every diagnostic line **and open the contact sheet PNG**. Inspect both the primary view (all key poses + midpoints) and the secondary depth-check view. Fix every `ERROR` and any visual flaw (wrong limb order, arm crossing the face, floating palm, hunched spine, hidden limb), then re-run.
   *Done when:* the command exits `0` (`[PASS]`), every declared contact reports acceptable slide and lift, and every tile in both rows of the contact sheet reads cleanly as the described exercise without relying on text labels.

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

- `view`: `"full"` (default slight 3/4), `"front"`, `"three-quarter"`, `"side"`, `"floor"`, `"upper"`, `"head"`.
- `beat`: seconds between neighbouring poses. Add `"hold": s` on any pose that pauses.
- `loop`: `true` by default (solver returns smoothly to pose 0). Set `"loop": false` for one-shot motions.
- `seated`: `true` places the pelvis on the 0.45 m chair and draws the chair prop.
- `contacts`: array of bones pinned to the floor (`"footL"`, `"footR"`, `"handL"`, `"handR"`, `"kneeL"`, `"kneeR"`). Can be set at move level or overridden per pose (e.g., changing planted hand/knee across sides in bird dog).
- `focus`: array of bone/limb names highlighted in accent colour (`"armL"`, `"armR"`, `"legL"`, `"legR"`, `"arms"`, `"legs"`, `"torso"`, `"hips"`, `"spine"`, `"neck"`). Can be set at move level or per pose.
- `definingPose`: 0-based index shown when paused under `prefers-reduced-motion`.

## Skeleton & angle reference

Axes are right-handed figure space: **`+X` = figure's left, `+Y` = up, `+Z` = forward**.
Every rotation `[x, y, z]` is in degrees, applied **Y first (twist), then Z (sideways), then X (forward/back)**.
At `[0, 0, 0]` the figure stands straight facing `+Z` with arms hanging down.

- **Bones (15):** `hips` (root), `spine`, `neck`, `armL/R`, `elbowL/R`, `handL/R`, `legL/R`, `kneeL/R`, `footL/R`.
- **Mirroring:** write `"arm"`, `"elbow"`, `"hand"`, `"leg"`, `"knee"`, `"foot"` (without `L`/`R`) to set both sides symmetrically. Write `armR`/`legR` using the **same left-side sign convention** — the solver mirrors `Y` and `Z` automatically for right-side bones, and a specific `L`/`R` entry overrides the paired entry.
- **Rest defaults:** unset arms default to `arm [0, 0, 6]`, `elbow [-6, 0, 0]`. Set `"restPose": "zero"` to disable defaults.
- **Grounding:** the solver shifts the whole body vertically onto `y = 0` (or chair seat `0.45 m` when `seated: true`) and applies 2-bone IK to hold planted contacts without stretching bones. Use `"lift": m` only for jumps. Use `"pos": [x, 0, z]` for deliberate horizontal weight shifts (e.g., hip shift in a side stretch).

### Verified starting angles (left-side convention)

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
| Seated on chair (`"seated": true`) | `leg [-90, 0, 4]`, `knee [90, 0, 0]` |
| Lying on back, knees bent, feet flat (`"view": "floor"`) | `hips [-90, 0, 0]`, `leg [-48, 0, 4]`, `knee [96, 0, 0]`, `foot [-12, 0, 0]` |
| All fours (`"view": "floor"`) | `hips [70, 0, 0]`, `leg [-70, 0, 0]`, `knee [90, 0, 0]`, `foot [75, 0, 0]`, `arm [-76, 0, 0]`, `elbow [0, 0, 0]`, `hand [-74, 0, 0]` |
| Feet: toes pointed / toes pulled up | `foot [40, 0, 0]` / `foot [-25, 0, 0]` |

## Fixing checker diagnostics

- **`joint-limit`**: keep elbow `x` in `[-155, 12]` and knee `x` in `[-12, 160]` (elbows bend negative, knees bend positive). Check left/right mirroring when a side bends the wrong way.
- **`contact-slide` / `contact-lift`**: verify the bone listed in `contacts` actually reaches `y = 0` in that pose, and remove a limb from a pose's `contacts` array before lifting it.
- **`floor-penetration`**: for `seated: true`, bend `leg` and `knee` so feet land at `y = 0` rather than hanging below the floor.
- **`sudden-jump`**: add an intermediate pose whenever a joint rotates more than ~150° between neighbouring poses so shortest-path slerp takes the intended arc (e.g., lifting an arm out to the side before reaching overhead).
- **Depth illusion on contact sheet**: always read the second row (secondary view). If a limb hides behind the torso or reaches backward when it should reach forward, adjust the sign of `X` or `Z` and switch `view` to `"three-quarter"` or `"floor"`.
