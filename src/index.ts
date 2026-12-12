// public library entry point for posable.

export {
  BONE_NAMES,
  BONE_OFFSETS,
  BONE_PARENTS,
  FIGURE_HEIGHT,
  JOINT_LIMITS,
  REST_JOINTS,
  SEAT_HEIGHT,
  SEGMENT_LENGTHS,
  evaluateFK,
  figureBounds,
} from './figure.js';

export { EQUIPMENT, type Equipment, type Grip, type Prop } from './equipment.js';
export { SUPPORTS, supportContact, supportSurface, type Support, type Surface } from './support.js';
export { HAND_SHAPES, handGeometry, type Digit, type Finger, type FingerBend, type Fingers, type FingerShape, type HandAngles } from './hands.js';
export { CONTACTS, contactBone, contactOrigin } from './contacts.js';
export { DEFAULT_REST_POSE, expandPose, normalizeMove } from './move.js';
export { BAKE_FPS, solveMove, solveTwoBoneIK } from './solver.js';
export { checkSolvedMove } from './check.js';
export { VIEW_PRESETS, boundsForView, createCamera, defaultViewFor, secondaryViewFor } from './camera.js';
export { DEFAULT_FACE, getFace, listFaces, registerFace } from './looks/faces.js';
export { DEFAULT_LOOK, PALETTES, PALETTE_KEYS, blockyLook, getLook, getPalette, listLooks, listPalettes, registerLook, registerPalette, roundLook } from './looks/index.js';
export { mountPlayer, renderFrameToCanvas } from './player.js';

export type { Vec3, Mat3, Quat } from './math.js';
export type { Bone, BoneMap, Bounds, FK, Limb, Offsets, PairedBone, Side } from './figure.js';
export type { Attribution, Contact, Curve, DeskBreakMove, Focus, Move, MoveCatalog, MoveInput, NormalizedMove, NormalizedPose, NormalizedWaypoint, Pose, Waypoint } from './move.js';
export type { ArmCorrection } from './arm-clearance.js';
export type { Playback } from './timing.js';
export type { Frame, PoseTime, SolvedMove } from './solver.js';
export type { CheckReport, Diagnostic } from './check.js';
export type { Camera, CameraAngles, CameraOptions, Projection, View, ViewBounds } from './camera.js';
export type { Face, FaceInput, Look, LookInput, Palette, PaletteInput, PaletteKey, PaletteOverrides, RenderState } from './looks/index.js';
export type { Player, PlayerElement, PlayerOptions, RenderOptions } from './player.js';
