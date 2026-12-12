# Posable

A reusable exercise-animation system that plays pure-data moves on a fixed-proportion articulated figure, with swappable visual looks and an automated check loop for agents.

## Language

**Figure**

A simple human body with 15 named bones of fixed length, joint limits and surfaces that can touch the ground.
_Avoid_: Rig, character, model, avatar, mannequin

**Pose**

One configuration of the figure, expressed as bone rotations in degrees with optional joint offsets, finger shapes, contacts or a lift. An airborne pose shapes the body on the flight between takeoff and landing.
_Avoid_: Keyframe, frame, posture, stance

**Move**

The data for one exercise. A move contains timed poses, pacing, a loop mode, a preferred camera view and contact declarations.
_Avoid_: Exercise, clip, animation, sequence, routine

**Waypoint**

An intermediate pose on the way to the next numbered pose. Add it to the current pose’s `via` list to guide a reach or a step without changing the pose numbers used by a timer.

**Focus**

The parts of the figure a move highlights. A pose or waypoint can change the focus. The optional close-up fits all the highlights in one steady view.

**Look**

A swappable visual rendering layer that draws a posed figure and its surroundings onto a 2D canvas without touching move data or kinematics.
_Avoid_: Theme, style, skin, renderer, shader

**Player**

The part you embed on a web page to play a move in a chosen look. It supports pausing, stepping through poses and reduced motion.
_Avoid_: Viewer, widget, preview, canvas

**Contact**

A point on the figure that stays planted on the floor, seat, chair back or wall. A whole foot can stay put, rock from heel to toe, or turn about one named edge.
_Avoid_: Anchor, pin, ground lock

**Support**

A chair, stool, couch edge, chair back or wall. Both looks draw the same surface the solver uses to place the figure and the checker uses to measure contact.

**Equipment**

An optional object the figure holds, such as a ball or dumbbell. Its position comes from the solved hands or an explicit place in the scene. The floor, wall and furniture are supporting surfaces.

**Contact sheet**

A labelled grid showing poses and waypoints from two angles, plus midpoints of transitions from the first angle. A loop includes its return to the start.
_Avoid_: Filmstrip, storyboard, screenshot grid
