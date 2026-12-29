export const JOINTS = [
  'spine', 'head',
  'leftShoulder', 'leftElbow', 'rightShoulder', 'rightElbow',
  'leftHip', 'leftKnee', 'leftAnkle', 'rightHip', 'rightKnee', 'rightAnkle',
] as const;

export type JointName = (typeof JOINTS)[number];
export type Vec3 = readonly [x: number, y: number, z: number];

/**
 * How a body is held at one instant. Plain data, so clips are pure functions with no Three.js in them.
 *
 * The body faces +Z with +Y up, which puts its LEFT side at +X. All zeros is standing straight with
 * the arms hanging down. Angles are radians. A joint turns everything below it, so:
 *   spine, head     +x leans or nods forward, +y turns to the body's left
 *   shoulder, hip   -x swings the limb forward, +x back; leftShoulder +z and rightShoulder -z lift sideways
 *   elbow           -x bends the forearm forward
 *   knee            +x bends the shin back
 *   ankle           +x points the toes down
 */
export interface Pose {
  /** Moves the hips, as a fraction of body height, so one clip fits short and tall players. */
  move: Vec3;
  /** Turns the whole body about the hips, applied in the order Y, X, Z. */
  turn: Vec3;
  joints: Partial<Record<JointName, Vec3>>;
}

export const REST: Pose = { move: [0, 0, 0], turn: [0, 0, 0], joints: {} };
