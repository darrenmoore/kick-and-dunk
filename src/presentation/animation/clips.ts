import { cfg } from '../../content/config.ts';
import { aboveFloor } from './floor.ts';
import { curve, type Key, keyed, mirrored, STANCE, sway, wave } from './keyframes.ts';
import { type JointName, JOINTS, type Pose, type Vec3 } from './pose.ts';
import { moveClips } from './move_clips.ts';
import { partyClips } from './party_clips.ts';
import { showClips } from './show_clips.ts';

export interface Clip {
  label: string;
  /** Looping clips must end where they start. The others hold their last pose. */
  loop: boolean;
  /**
   * The pose at t, from 0 (start) to 1 (end). How long that takes is cfg('animation.seconds.<id>').
   * `lifted` means something else is already raising the player, so a jump must not add its own height.
   */
  pose(t: number, lifted?: boolean): Pose;
  /** For clips made to go with a ball: the middle of it at t, from between the feet, in body heights. */
  ball?(t: number, radius: number): Vec3;
  /** For a move: what hits the ball, or carries it there. The right one, or the left in a mirror. */
  touches?: 'foot' | 'head' | 'hand' | 'hands';
}

/** Deep bend with flat feet: both the wind-up and the landing of a jump. */
const CROUCH = {
  leftHip: [-1.15, 0, 0.3], leftKnee: [1.95, 0, 0], leftAnkle: [-0.8, 0, -0.3],
  rightHip: [-1.15, 0, -0.3], rightKnee: [1.95, 0, 0], rightAnkle: [-0.8, 0, 0.3],
} satisfies Partial<Key>;

const LEGS_LONG = {
  leftHip: [0.2, 0, 0.1], leftKnee: [0.1, 0, 0], leftAnkle: [0.8, 0, 0],
  rightHip: [0.2, 0, -0.1], rightKnee: [0.1, 0, 0], rightAnkle: [0.8, 0, 0],
} satisfies Partial<Key>;

function idle(t: number): Pose {
  const breath = wave(t, 2);
  const weight = sway(t);
  const nudge = (name: JointName, x: number, y: number, z: number): Vec3 => {
    const [sx, sy, sz] = STANCE[name];
    return [sx + x, sy + y, sz + z];
  };
  return aboveFloor({
    // Below the floor on purpose, so the feet always carry the weight.
    move: [weight * 0.03, -1, 0],
    turn: [0, weight * 0.06, 0],
    joints: {
      spine: nudge('spine', -breath * 0.09, 0, -weight * 0.07),
      head: nudge('head', breath * 0.07, weight * 0.14, weight * 0.05),
      leftShoulder: nudge('leftShoulder', 0, 0, breath * 0.16),
      leftElbow: nudge('leftElbow', -breath * 0.15, 0, 0),
      rightShoulder: nudge('rightShoulder', 0, 0, -breath * 0.16),
      rightElbow: nudge('rightElbow', -breath * 0.15, 0, 0),
      leftHip: nudge('leftHip', breath * 0.12, 0, -weight * 0.09),
      leftKnee: nudge('leftKnee', -breath * 0.24, 0, 0),
      leftAnkle: nudge('leftAnkle', breath * 0.12, 0, weight * 0.09),
      rightHip: nudge('rightHip', breath * 0.12, 0, -weight * 0.09),
      rightKnee: nudge('rightKnee', -breath * 0.24, 0, 0),
      rightAnkle: nudge('rightAnkle', breath * 0.12, 0, weight * 0.09),
    },
  });
}

/** Both hands round a ball in front of the chest, low enough that this big a head does not hide in it. */
export const HOLDING = {
  leftShoulder: [-0.42, 0, 0.07], leftElbow: [-1.2, 0, 0], rightShoulder: [-0.42, 0, -0.07], rightElbow: [-1.2, 0, 0],
} satisfies Partial<Key>;

function hold(t: number): Pose {
  const { joints, ...body } = idle(t);
  return { ...body, joints: { ...joints, ...HOLDING } };
}

/** One leg of the run, from its foot landing in front to landing there again. */
function runningLeg(t: number): { hip: number; knee: number; ankle: number } {
  const through = (...points: (readonly [number, number])[]) => curve(points, t, true);
  return {
    hip: through([0, -0.85], [0.14, -0.15], [0.32, 1.05], [0.44, 0.85], [0.62, -0.6], [0.8, -1.8], [1, -0.85]),
    knee: through([0, 0.3], [0.14, 0.55], [0.32, 0.15], [0.5, 1.7], [0.62, 2.1], [0.8, 1.5], [1, 0.3]),
    ankle: through([0, 0.1], [0.14, -0.4], [0.32, 0.6], [0.5, 0.7], [0.8, -0.1], [1, 0.1]),
  };
}

function run(t: number): Pose {
  const left = runningLeg(t);
  const right = runningLeg((t + 0.5) % 1);
  // Arms swing with the opposite leg: +1 is the left arm fully forward.
  const swing = -Math.cos((t - 0.03) * Math.PI * 2);
  const arm = (forward: number): { shoulder: number; elbow: number } => ({
    shoulder: 0.2 - forward * 1.45,
    elbow: -1.65 - forward * 0.35,
  });
  const leftArm = arm(swing);
  const rightArm = arm(-swing);
  const hop = curve([[0, 0.35], [0.12, 0], [0.4, 1], [0.5, 0.35]], t % 0.5, true);
  return aboveFloor({
    move: [0, -0.05 + hop * cfg('animation.leap.run'), 0],
    turn: [0.12, -swing * 0.2, 0],
    joints: {
      spine: [0.48, swing * -0.42, 0],
      head: [-0.46, swing * 0.47, 0],
      leftShoulder: [leftArm.shoulder, 0, 0.4],
      leftElbow: [leftArm.elbow, 0, 0],
      rightShoulder: [rightArm.shoulder, 0, -0.4],
      rightElbow: [rightArm.elbow, 0, 0],
      leftHip: [left.hip, 0, 0.05],
      leftKnee: [left.knee, 0, 0],
      leftAnkle: [left.ankle, 0, 0],
      rightHip: [right.hip, 0, -0.05],
      rightKnee: [right.knee, 0, 0],
      rightAnkle: [right.ankle, 0, 0],
    },
  });
}

/** Leaning right into it with both arms swept back: faster than anybody can run. */
function dash(t: number): Pose {
  const { joints, ...body } = run(t);
  const [, twist] = joints.spine ?? STANCE.spine;
  const flutter = sway(t, 2) * 0.06;
  return {
    ...body,
    turn: [0.3, body.turn[1] * 0.5, 0],
    joints: {
      ...joints,
      spine: [0.5, twist * 0.3, 0],
      head: [-0.65, twist * -0.3, 0],
      leftShoulder: [1.35 + flutter, 0, 0.45],
      leftElbow: [-0.05, 0, 0],
      rightShoulder: [1.35 - flutter, 0, -0.45],
      rightElbow: [-0.05, 0, 0],
    },
  };
}

/** The run, with arms that keep still round the ball. */
function carry(t: number): Pose {
  const { joints, ...body } = run(t);
  const [, twist] = joints.spine ?? STANCE.spine;
  const bob = sway(t, 2) * 0.07;
  const [reach, bend] = [HOLDING.leftShoulder[0] + 0.16 + bob, HOLDING.leftElbow[0] - bob];
  return {
    ...body,
    joints: {
      ...joints,
      spine: [0.32, twist * 0.3, 0],
      head: [-0.3, twist * -0.3, 0],
      leftShoulder: [reach, 0, 0.07],
      leftElbow: [bend, 0, 0],
      rightShoulder: [reach, 0, -0.07],
      rightElbow: [bend, 0, 0],
    },
  };
}

/** Right foot. It meets the ball at animation.contact.kick. */
const kick = (t: number) => keyed(t, [
  { at: 0 },
  {
    at: 0.2, turn: [0.1, -0.5, 0], spine: [0.25, -0.3, 0], head: [-0.1, 0.6, 0],
    leftShoulder: [-1.0, 0, 0.9], leftElbow: [-0.4, 0, 0], rightShoulder: [0.9, 0, -0.8], rightElbow: [-0.7, 0, 0],
    leftHip: [-0.45, 0, 0.12], leftKnee: [0.6, 0, 0], leftAnkle: [-0.25, 0, -0.12],
    rightHip: [0.95, 0, -0.15], rightKnee: [1.6, 0, 0], rightAnkle: [0.5, 0, 0],
  },
  {
    at: 0.36, turn: [-0.1, 0.25, 0], spine: [0.1, 0.2, 0], head: [0.05, -0.3, 0],
    leftShoulder: [0.4, 0, 1.2], leftElbow: [-0.4, 0, 0], rightShoulder: [-0.2, 0, -1.0], rightElbow: [-0.5, 0, 0],
    leftHip: [-0.1, 0, 0.1], leftKnee: [0.35, 0, 0], leftAnkle: [-0.15, 0, -0.1],
    rightHip: [-0.6, 0, 0], rightKnee: [0.3, 0, 0], rightAnkle: [0.5, 0, 0],
  },
  {
    at: 0.5, turn: [-0.42, 0.6, 0.12], spine: [0.0, 0.35, 0], head: [0.25, -0.65, 0],
    leftShoulder: [0.9, 0, 1.3], leftElbow: [-0.4, 0, 0], rightShoulder: [0.3, 0, -1.4], rightElbow: [-0.6, 0, 0],
    leftHip: [0.3, 0, 0.1], leftKnee: [0.1, 0, 0], leftAnkle: [0.7, 0, -0.1],
    rightHip: [-1.95, 0, 0.05], rightKnee: [0.05, 0, 0], rightAnkle: [0.5, 0, 0],
  },
  {
    at: 0.74, turn: [0, 0.2, 0], spine: [0.25, 0.1, 0], head: [-0.1, -0.2, 0],
    leftShoulder: [0.3, 0, 0.7], rightShoulder: [-0.2, 0, -0.7],
    leftHip: [-0.5, 0, 0.15], leftKnee: [0.85, 0, 0], leftAnkle: [-0.35, 0, -0.15],
    rightHip: [-0.9, 0, -0.1], rightKnee: [0.9, 0, 0], rightAnkle: [0, 0, 0],
  },
  { at: 1 },
]);

/** Both hands, from the chest up and out past the face. The ball leaves them at animation.contact.throw. */
const throwBall = (t: number) => keyed(t, [
  { at: 0 },
  { at: 0.18, ...CROUCH, ...HOLDING, spine: [0.35, 0, 0], head: [-0.35, 0, 0] },
  {
    at: 0.42, ...LEGS_LONG, spine: [-0.05, 0, 0], head: [-0.1, 0, 0],
    leftShoulder: [-2.15, 0, 0.2], leftElbow: [-0.25, 0, 0], rightShoulder: [-2.15, 0, -0.2], rightElbow: [-0.25, 0, 0],
  },
  {
    at: 0.64, spine: [0.2, 0, 0], head: [-0.25, 0, 0],
    leftShoulder: [-1.75, 0, 0.35], leftElbow: [-0.1, 0, 0], rightShoulder: [-1.75, 0, -0.35], rightElbow: [-0.1, 0, 0],
  },
  { at: 1 },
]);

/** The right foot scoops the ball up in front, and both hands are there to meet it. */
const flick = (t: number) => {
  const REACHING = {
    leftShoulder: [-0.75, 0, 0.2], leftElbow: [-0.7, 0, 0], rightShoulder: [-0.75, 0, -0.2], rightElbow: [-0.7, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    {
      at: 0.16, spine: [0.4, 0, 0], head: [0, 0, 0],
      leftShoulder: [0.2, 0, 0.9], leftElbow: [-0.6, 0, 0], rightShoulder: [0.2, 0, -0.9], rightElbow: [-0.6, 0, 0],
      leftHip: [-0.4, 0, 0.2], leftKnee: [0.75, 0, 0], leftAnkle: [-0.35, 0, -0.2],
      rightHip: [-0.6, 0, -0.05], rightKnee: [0.35, 0, 0], rightAnkle: [0.3, 0, 0],
    },
    {
      at: 0.42, ...REACHING, turn: [-0.12, 0, 0], spine: [0.1, 0, 0], head: [0.1, 0, 0],
      leftHip: [0, 0, 0.12], leftKnee: [0.35, 0, 0], leftAnkle: [-0.2, 0, -0.12],
      rightHip: [-1.5, 0, -0.05], rightKnee: [0.75, 0, 0], rightAnkle: [-0.35, 0, 0],
    },
    { at: 0.72, ...HOLDING },
    { at: 1 },
  ]);
};

const ARMS_BACK = {
  leftShoulder: [1.1, 0, 0.5], leftElbow: [-0.3, 0, 0], rightShoulder: [1.1, 0, -0.5], rightElbow: [-0.3, 0, 0],
} satisfies Partial<Key>;

const LANDING = {
  ...CROUCH, spine: [0.5, 0, 0], head: [-0.35, 0, 0],
  leftShoulder: [0.2, 0, 1.2], leftElbow: [-0.3, 0, 0], rightShoulder: [0.2, 0, -1.2], rightElbow: [-0.3, 0, 0],
} satisfies Partial<Key>;

/** Where the jump leaves the ground, is highest and lands again, for matching it to a real jump. */
export const JUMP = { up: 0.22, top: 0.48, down: 0.76 };

const jump = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.jump');
  return keyed(t, [
    { at: 0 },
    { at: 0.16, ...CROUCH, ...ARMS_BACK, spine: [0.65, 0, 0], head: [-0.5, 0, 0] },
    {
      at: 0.28, air: top * 0.4, ...LEGS_LONG, spine: [-0.1, 0, 0], head: [-0.2, 0, 0],
      leftShoulder: [-2.5, 0, 0.5], leftElbow: [-0.3, 0, 0], rightShoulder: [-2.5, 0, -0.5], rightElbow: [-0.3, 0, 0],
    },
    {
      at: JUMP.top, air: top, spine: [0.2, 0, 0],
      leftShoulder: [0.2, 0, 2.3], leftElbow: [-0.2, 0, 0], rightShoulder: [0.2, 0, -2.3], rightElbow: [-0.3, 0, 0],
      leftHip: [-1.35, 0, 0.3], leftKnee: [1.9, 0, 0], leftAnkle: [0.3, 0, 0],
      rightHip: [-1.0, 0, -0.3], rightKnee: [2.0, 0, 0], rightAnkle: [0.4, 0, 0],
    },
    {
      at: 0.68, air: top * 0.35, spine: [0.15, 0, 0],
      leftShoulder: [0, 0, 1.6], leftElbow: [-0.3, 0, 0], rightShoulder: [0, 0, -1.6], rightElbow: [-0.3, 0, 0],
      leftHip: [-0.3, 0, 0.2], leftKnee: [0.3, 0, 0], leftAnkle: [0.2, 0, 0],
      rightHip: [-0.3, 0, -0.2], rightKnee: [0.3, 0, 0], rightAnkle: [0.2, 0, 0],
    },
    { at: 0.8, ...LANDING },
    { at: 1 },
  ]);
};

/** The jump, but the hands come together round the ball. */
function catchBall(t: number, lifted?: boolean): Pose {
  const { joints, ...body } = jump(t, lifted);
  const closed = curve([[0, 0], [0.25, 1], [0.85, 1], [1, 0]], t);
  const towards = (name: keyof typeof HOLDING): Vec3 => {
    const [x, y, z] = joints[name] ?? STANCE[name];
    const [heldX, heldY, heldZ] = HOLDING[name];
    return [x + (heldX - x) * closed, y + (heldY - y) * closed, z + (heldZ - z) * closed];
  };
  return {
    ...body,
    joints: {
      ...joints,
      leftShoulder: towards('leftShoulder'),
      leftElbow: towards('leftElbow'),
      rightShoulder: towards('rightShoulder'),
      rightElbow: towards('rightElbow'),
    },
  };
}

/** Right hand. The ball goes down through the hoop at 0.56. */
const dunk = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.dunk');
  return keyed(t, [
    { at: 0 },
    { at: 0.14, ...CROUCH, ...ARMS_BACK, spine: [0.7, 0, 0], head: [-0.55, 0, 0] },
    {
      at: 0.26, air: top * 0.45, turn: [0.1, 0.2, -0.1], spine: [-0.05, 0, -0.15], head: [-0.3, 0, -0.15],
      leftShoulder: [-1.4, 0, 0.7], leftElbow: [-0.5, 0, 0], rightShoulder: [-2.4, 0, -0.6], rightElbow: [-0.2, 0, 0],
      leftHip: [-1.3, 0, 0.1], leftKnee: [1.6, 0, 0], leftAnkle: [0.3, 0, 0],
      rightHip: [0.5, 0, -0.1], rightKnee: [0.2, 0, 0], rightAnkle: [0.8, 0, 0],
    },
    {
      // Body and head lean away from the ball, or this big a head would be higher than the hand.
      at: 0.46, air: top, turn: [-0.15, -0.35, -0.32], spine: [-0.2, -0.15, -0.42], head: [0.05, 0.35, -0.38],
      leftShoulder: [-0.7, 0, 1.0], leftElbow: [-0.5, 0, 0], rightShoulder: [-3.0, 0, -0.75], rightElbow: [-0.1, 0, 0],
      leftHip: [-1.7, 0, 0.3], leftKnee: [1.8, 0, 0], leftAnkle: [0.4, 0, 0],
      rightHip: [0.45, 0, -0.3], rightKnee: [1.5, 0, 0], rightAnkle: [0.7, 0, 0],
    },
    {
      at: 0.56, air: top * 0.92, turn: [0.3, 0.25, 0], spine: [0.6, 0.25, 0], head: [-0.2, -0.3, 0],
      leftShoulder: [0.7, 0, 1.0], leftElbow: [-0.4, 0, 0], rightShoulder: [-1.2, 0, -0.1], rightElbow: [-0.1, 0, 0],
      leftHip: [-1.1, 0, 0.35], leftKnee: [1.4, 0, 0], leftAnkle: [0.4, 0, 0],
      rightHip: [-0.8, 0, -0.35], rightKnee: [1.5, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    {
      at: 0.72, air: top * 0.35, spine: [0.3, 0, 0],
      leftShoulder: [0.2, 0, 1.5], leftElbow: [-0.3, 0, 0], rightShoulder: [-0.5, 0, -1.0], rightElbow: [-0.3, 0, 0],
      leftHip: [-0.4, 0, 0.25], leftKnee: [0.4, 0, 0], leftAnkle: [0.2, 0, 0],
      rightHip: [-0.4, 0, -0.25], rightKnee: [0.4, 0, 0], rightAnkle: [0.2, 0, 0],
    },
    { at: 0.82, ...LANDING },
    { at: 1 },
  ]);
};

/** To the body's left. `mirrored` gives the dive to the right. */
const dive = (t: number) => {
  // Body and head tip up, away from the leading arm, or this big a head would hide the reach.
  const REACH = {
    spine: [-0.2, 0, 0.4], head: [0, 0, 0.4],
    leftShoulder: [0, 0, 2.5], leftElbow: [-0.1, 0, 0], rightShoulder: [0.05, 0, -2.2], rightElbow: [-0.1, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    {
      at: 0.13, ...CROUCH, turn: [0, 0, -0.35], spine: [0.4, 0, -0.1], head: [-0.3, 0, 0.3],
      leftShoulder: [0.3, 0, 0.6], rightShoulder: [0.3, 0, -0.9],
    },
    {
      at: 0.3, air: cfg('animation.leap.dive'), slide: [0.25, 0], turn: [0, 0, -1.25], ...REACH,
      leftHip: [0.1, 0, 0.1], leftKnee: [0.2, 0, 0], leftAnkle: [0.7, 0, 0],
      rightHip: [-0.5, 0, -0.5], rightKnee: [1.0, 0, 0], rightAnkle: [0.6, 0, 0],
    },
    {
      at: 0.48, slide: [0.35, 0], turn: [0, 0, -1.7], ...REACH, leftShoulder: [0, 0, 2.9],
      leftHip: [0, 0, 0], leftKnee: [0.4, 0, 0], leftAnkle: [0.6, 0, 0],
      rightHip: [-0.4, 0, -0.3], rightKnee: [0.8, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    {
      at: 0.6, slide: [0.36, 0], turn: [0, 0, -1.67], ...REACH, leftShoulder: [0, 0, 2.9],
      leftHip: [-0.1, 0, 0], leftKnee: [0.5, 0, 0], leftAnkle: [0.5, 0, 0],
      rightHip: [-0.4, 0, -0.1], rightKnee: [0.8, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    {
      at: 0.8, slide: [0.15, 0], turn: [0.2, 0, -0.6], spine: [0.5, 0, 0.1], head: [-0.4, 0, 0.3],
      leftShoulder: [-0.2, 0, 0.9], leftElbow: [-0.2, 0, 0], rightShoulder: [-0.6, 0, -0.5],
      ...CROUCH,
    },
    { at: 1 },
  ]);
};

/** Trips forward, teeters back on one leg, tips sideways, then saves it. */
function stumble(t: number): Pose {
  const wobble = keyed(t, [
    { at: 0 },
    {
      at: 0.14, turn: [0.45, 0, 0.1], spine: [0.4, 0, 0], head: [-0.4, 0, 0.2],
      leftHip: [-1.2, 0, 0.1], leftKnee: [0.9, 0, 0], leftAnkle: [0, 0, 0],
      rightHip: [0.5, 0, -0.1], rightKnee: [0.5, 0, 0], rightAnkle: [0.3, 0, 0],
    },
    {
      at: 0.36, turn: [-0.35, 0.2, -0.25], spine: [-0.35, 0, -0.1], head: [0.3, 0, -0.2],
      leftHip: [0.1, 0, 0.1], leftKnee: [0.5, 0, 0], leftAnkle: [-0.2, 0, 0],
      rightHip: [-1.5, 0, -0.4], rightKnee: [0.8, 0, 0], rightAnkle: [-0.3, 0, 0],
    },
    {
      at: 0.6, turn: [0.2, -0.2, 0.25], spine: [0.3, 0, 0.1], head: [-0.2, 0, 0.2],
      leftHip: [-1.0, 0, 0.6], leftKnee: [1.2, 0, 0], leftAnkle: [0, 0, 0],
      rightHip: [-0.5, 0, -0.15], rightKnee: [0.7, 0, 0], rightAnkle: [-0.4, 0, 0],
    },
    { at: 0.8, ...CROUCH, spine: [0.2, 0, -0.1], head: [-0.1, 0, -0.1] },
    { at: 1 },
  ]);
  const flail = curve([[0, 0], [0.14, 1], [0.6, 1], [0.95, 0]], t);
  const round = t * Math.PI * 2 * 3;
  const whirl = (side: 1 | -1, phase: number, rest: Vec3): Vec3 => [
    rest[0] * (1 - flail),
    side * flail * 0.9 * Math.sin(round + phase),
    rest[2] + (side * (1.6 + 0.9 * Math.cos(round + phase)) - rest[2]) * flail,
  ];
  return aboveFloor({
    ...wobble,
    joints: {
      ...wobble.joints,
      leftShoulder: whirl(1, 0, STANCE.leftShoulder),
      rightShoulder: whirl(-1, Math.PI, STANCE.rightShoulder),
      leftElbow: [STANCE.leftElbow[0] * (1 - flail * 0.75), 0, 0],
      rightElbow: [STANCE.rightElbow[0] * (1 - flail * 0.75), 0, 0],
    },
  });
}

/** Low, with the arms wide, and the weight going from one foot to the other: a keeper, or anyone about to defend. */
const ready = (t: number): Pose => {
  const toRight = {
    slide: [-0.045, -0.04], spine: [0.5, 0.06, 0.05], head: [-0.4, -0.06, -0.03],
    leftHip: [-0.71, -0.05, 0.63], leftKnee: [1.07, 0, 0], leftAnkle: [-0.29, -0.1, -0.5],
    rightHip: [-0.85, -0.05, -0.33], rightKnee: [1.47, 0, 0], rightAnkle: [-0.6, -0.02, 0.18],
    leftShoulder: [-0.8, -0.21, 1.2], leftElbow: [-0.75, 0.03, -0.13],
    rightShoulder: [-0.72, 0.09, -0.95], rightElbow: [-1.45, 0.05, -0.06],
  } satisfies Partial<Key>;
  const middle = {
    slide: [0, -0.03], air: -0.055, spine: [0.44, 0, 0], head: [-0.36, 0, 0],
    leftHip: [-0.68, 0, 0.46], leftKnee: [1.12, 0, 0], leftAnkle: [-0.42, 0, -0.38],
    rightHip: [-0.68, 0, -0.46], rightKnee: [1.12, 0, 0], rightAnkle: [-0.42, 0, 0.38],
    leftShoulder: [-0.7, -0.1, 1.15], leftElbow: [-1.05, 0, -0.03], rightShoulder: [-0.7, 0.1, -1.15], rightElbow: [-1.05, 0, 0.03],
  } satisfies Partial<Key>;
  const half = (u: number) => keyed(u, [{ at: 0, ...toRight }, { at: 0.5, ...middle }, { at: 1, ...toRight }], true);
  // One side is hand-set and the other is its mirror image, so neither foot is the favourite.
  const right = half(t);
  const left = mirrored(half((t + 0.5) % 1));
  const across = wave(t);
  const between = (a: Vec3 = STANCE.spine, b: Vec3 = STANCE.spine): Vec3 =>
    [a[0] + (b[0] - a[0]) * across, a[1] + (b[1] - a[1]) * across, a[2] + (b[2] - a[2]) * across];
  return aboveFloor({
    move: between(right.move, left.move),
    turn: right.turn,
    joints: Object.fromEntries(JOINTS.map((name) => [name, between(right.joints[name], left.joints[name])])),
  });
};

/** Slides in with the right foot out in front, sitting back on the other leg. */
const tackle = (t: number) => {
  const SLIDING = {
    turn: [-0.55, 0.15, 0.12], spine: [0.42, -0.1, 0], head: [0.1, 0, 0],
    leftShoulder: [0.75, 0, 0.75], leftElbow: [-0.35, 0, 0], rightShoulder: [-0.9, 0, -0.9], rightElbow: [-0.5, 0, 0],
    leftHip: [-1.05, 0, 0.45], leftKnee: [2.35, 0, 0], leftAnkle: [0.5, 0, 0],
    rightHip: [-1.05, 0, -0.08], rightKnee: [0.08, 0, 0], rightAnkle: [-0.1, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.2, ...SLIDING, turn: [-0.35, 0.1, 0.08], slide: [0, 0.05] },
    { at: 0.42, ...SLIDING, slide: [0, 0.12] },
    { at: 0.62, ...SLIDING, slide: [0, 0.12], rightHip: [-1.1, 0, -0.1], head: [0.15, 0, 0] },
    { at: 0.84, ...CROUCH, spine: [0.45, 0, 0], head: [-0.35, 0, 0], leftShoulder: [0.3, 0, 0.7], rightShoulder: [-0.2, 0, -0.7] },
    { at: 1 },
  ]);
};

/** As wide as they can get, all at once: what a keeper does with no time left. Under them there is room for a ball. */
const spread = (t: number) => {
  const WIDE = {
    spine: [0.12, 0, 0], head: [-0.12, 0, 0],
    leftShoulder: [-0.15, 0, 1.55], leftElbow: [-0.1, 0, 0], rightShoulder: [-0.15, 0, -1.55], rightElbow: [-0.1, 0, 0],
    leftHip: [-0.35, 0, 0.95], leftKnee: [0.35, 0, 0], leftAnkle: [0, 0, -0.75],
    rightHip: [-0.35, 0, -0.95], rightKnee: [0.35, 0, 0], rightAnkle: [0, 0, 0.75],
  } satisfies Partial<Key>;
  return keyed(t, [{ at: 0 }, { at: 0.16, ...WIDE }, { at: 0.72, ...WIDE, leftShoulder: [-0.1, 0, 1.35], rightShoulder: [-0.1, 0, -1.35] }, { at: 1 }]);
};

/** Where did it go? Looks between their own legs, comes up again and throws up their hands. */
const fooled = (t: number) => {
  const APART = {
    leftHip: [-1.35, 0, 0.6], leftKnee: [0.35, 0, 0], leftAnkle: [-0.2, 0, -0.45],
    rightHip: [-1.35, 0, -0.6], rightKnee: [0.35, 0, 0], rightAnkle: [-0.2, 0, 0.45],
  } satisfies Partial<Key>;
  const PEEPING = {
    ...APART, turn: [0.7, 0, 0], spine: [1.15, 0, 0], head: [0.75, 0, 0],
    leftShoulder: [-0.6, 0, 0.75], leftElbow: [-0.5, 0, 0], rightShoulder: [-0.6, 0, -0.75], rightElbow: [-0.5, 0, 0],
  } satisfies Partial<Key>;
  const SHRUG = {
    spine: [-0.05, 0, 0], head: [0, 0, 0.25],
    leftShoulder: [-0.25, 0, 1.25], leftElbow: [-0.9, 0, 0.7], rightShoulder: [-0.25, 0, -1.25], rightElbow: [-0.9, 0, -0.7],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.16, ...PEEPING },
    { at: 0.42, ...PEEPING, head: [0.75, 0, 0.3] },
    { at: 0.58, ...SHRUG },
    { at: 0.72, ...SHRUG, head: [0, 0, -0.25] },
    { at: 0.86, ...SHRUG, head: [0, 0, 0.2] },
    { at: 1 },
  ]);
};

/** The right foot rolls the ball out a little and back: a pass with nobody to pass to. */
const tap = (t: number) => keyed(t, [
  { at: 0 },
  {
    at: 0.4, turn: [-0.06, 0.12, 0], spine: [0.22, 0.05, 0], head: [-0.05, -0.1, 0],
    leftShoulder: [0.1, 0, 0.8], leftElbow: [-0.6, 0, 0], rightShoulder: [0.1, 0, -0.8], rightElbow: [-0.6, 0, 0],
    leftHip: [-0.2, 0, 0.12], leftKnee: [0.5, 0, 0], leftAnkle: [-0.3, 0, -0.12],
    rightHip: [-0.85, 0, 0], rightKnee: [0.35, 0, 0], rightAnkle: [0.1, 0, 0],
  },
  { at: 1 },
]);

/** The same with the ball in the hands: they push it out and pull it in again. */
const bob = (t: number) => keyed(t, [
  { at: 0 },
  {
    at: 0.2, spine: [0.02, 0, 0],
    leftShoulder: [-0.55, 0, 0.07], leftElbow: [-1.05, 0, 0], rightShoulder: [-0.55, 0, -0.07], rightElbow: [-1.05, 0, 0],
  },
  {
    at: 0.5, spine: [0.12, 0, 0],
    leftShoulder: [-1.02, 0, 0.07], leftElbow: [-0.45, 0, 0], rightShoulder: [-1.02, 0, -0.07], rightElbow: [-0.45, 0, 0],
  },
  { at: 1 },
]);

/** A hop with the right fist punching up, landing with both fists pulled in. */
function hop(t: number): Pose {
  const top = cfg('animation.leap.celebrate');
  const landed = {
    ...CROUCH, spine: [0.3, 0, 0], head: [-0.3, 0, 0],
    leftShoulder: [-0.35, 0, 0.85], leftElbow: [-2.2, 0, 0], rightShoulder: [-0.35, 0, -0.85], rightElbow: [-2.2, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0, ...landed },
    {
      at: 0.24, air: top * 0.55, spine: [-0.1, 0.2, 0], head: [-0.25, 0, 0], ...LEGS_LONG,
      leftShoulder: [0.2, 0, 1.1], leftElbow: [-2.0, 0, 0], rightShoulder: [-1.9, 0, -0.7], rightElbow: [-1.3, 0, 0],
    },
    {
      at: 0.5, air: top, turn: [-0.1, 0.35, -0.22], spine: [-0.15, 0.15, -0.35], head: [-0.15, 0, -0.32],
      leftShoulder: [-0.2, 0, 0.95], leftElbow: [-2.2, 0, 0], rightShoulder: [0.2, 0, -2.75], rightElbow: [-0.1, 0, 0],
      leftHip: [-1.3, 0, 0.35], leftKnee: [1.9, 0, 0], leftAnkle: [0.4, 0, 0],
      rightHip: [0.2, 0, -0.35], rightKnee: [1.2, 0, 0], rightAnkle: [0.6, 0, 0],
    },
    {
      at: 0.78, air: top * 0.5, spine: [0, 0, 0], head: [-0.2, 0, 0], ...LEGS_LONG,
      leftShoulder: [0.3, 0, 1.0], leftElbow: [-1.9, 0, 0], rightShoulder: [-0.2, 0, -2.0], rightElbow: [-0.8, 0, 0],
    },
    { at: 1, ...landed },
  ]);
}

const celebrate = (t: number): Pose => (t < 0.5 ? hop(t * 2) : mirrored(hop(t * 2 - 1)));

export const clips = {
  idle: { label: 'Idle', loop: true, pose: idle },
  run: { label: 'Run', loop: true, pose: run },
  hold: { label: 'Hold ball', loop: true, pose: hold },
  carry: { label: 'Run with ball', loop: true, pose: carry },
  dash: { label: 'Dash', loop: true, pose: dash },
  kick: { label: 'Kick', loop: false, pose: kick },
  flick: { label: 'Flick up', loop: false, pose: flick },
  throw: { label: 'Throw', loop: false, pose: throwBall },
  jump: { label: 'Jump', loop: false, pose: jump },
  catch: { label: 'Jump and catch', loop: false, pose: catchBall },
  dunk: { label: 'Dunk', loop: false, pose: dunk },
  dive: { label: 'Dive', loop: false, pose: dive },
  stumble: { label: 'Stumble', loop: false, pose: stumble },
  ready: { label: 'Get ready', loop: true, pose: ready },
  tackle: { label: 'Tackle', loop: false, pose: tackle },
  spread: { label: 'Big keeper', loop: false, pose: spread },
  fooled: { label: 'Where did it go?', loop: false, pose: fooled },
  tap: { label: 'Tap the ball', loop: false, pose: tap },
  bob: { label: 'Bob the ball', loop: false, pose: bob },
  celebrate: { label: 'Celebrate', loop: true, pose: celebrate },
  ...moveClips,
  ...showClips,
  ...partyClips,
} satisfies Record<string, Clip>;

export type ClipId = keyof typeof clips;
