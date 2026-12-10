# Figure Player

A reusable exercise-animation system that plays pure-data moves on a fixed-proportion articulated figure, with swappable visual looks and an automated check loop for agents.

## Language

**Figure**:
The articulated human body — a fixed-length skeleton of 15 named bones with anatomical joint limits and ground-contact surfaces.
_Avoid_: Rig, character, model, avatar, mannequin

**Pose**:
One static configuration of the figure, expressed as bone rotations in degrees (plus optional root offset, lift, and active contacts).
_Avoid_: Keyframe, frame, posture, stance

**Move**:
One animated physical exercise stored as pure data: a sequence of timed poses, pacing, loop mode, camera view hint, and contact declarations.
_Avoid_: Exercise, clip, animation, sequence, routine

**Look**:
A swappable visual rendering layer that draws a posed figure and its supporting floor or seat onto a 2D canvas without touching move data or kinematics.
_Avoid_: Theme, style, skin, renderer, shader

**Player**:
The embeddable widget that plays a move through a look on a web page, with play/pause, pose stepping, and reduced-motion support.
_Avoid_: Viewer, widget, preview, canvas

**Contact**:
A touch between a body part (foot, hand, knee, pelvis, or back) and the floor or seat that stays planted without sliding or sinking through the surface.
_Avoid_: Anchor, pin, ground lock

**Contact sheet**:
A labelled grid of key-pose and midpoint frames rendered from a move (in primary and secondary angles) so an agent or human can inspect the motion at a glance.
_Avoid_: Filmstrip, storyboard, screenshot grid
