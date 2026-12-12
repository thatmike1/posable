# Posable

A reusable exercise-animation system that plays pure-data moves on a fixed-proportion articulated figure, with swappable visual looks and an automated check loop for agents.

## Language

**Figure**:
The articulated human body — a fixed-length skeleton of 15 named bones with anatomical joint limits and ground-contact surfaces.
_Avoid_: Rig, character, model, avatar, mannequin

**Pose**:
One configuration of the figure, expressed as bone rotations in degrees with optional joint offsets, finger shapes, contacts or a lift. An airborne pose shapes the body on the flight between takeoff and landing.
_Avoid_: Keyframe, frame, posture, stance

**Move**:
One animated physical exercise stored as pure data: a sequence of timed poses, pacing, loop mode, camera view hint, and contact declarations.
_Avoid_: Exercise, clip, animation, sequence, routine

**Focus**

The parts of the figure a move highlights. A pose or waypoint can change the focus. The optional close-up fits all the highlights in one steady view.

**Look**:
A swappable visual rendering layer that draws a posed figure and its surroundings onto a 2D canvas without touching move data or kinematics.
_Avoid_: Theme, style, skin, renderer, shader

**Player**:
The embeddable widget that plays a move through a look on a web page, with play/pause, pose stepping, and reduced-motion support.
_Avoid_: Viewer, widget, preview, canvas

**Contact**:
A point on the figure that stays planted on the floor, seat, chair back or wall. A whole foot can stay put, rock from heel to toe, or turn about one named edge.
_Avoid_: Anchor, pin, ground lock

**Equipment**

An optional object the figure holds, such as a ball or dumbbell. Its position comes from the solved hands or an explicit place in the scene. The floor, wall and furniture are supporting surfaces.

**Contact sheet**:
A labelled grid of key-pose and midpoint frames rendered from a move (in primary and secondary angles) so an agent or human can inspect the motion at a glance.
_Avoid_: Filmstrip, storyboard, screenshot grid
