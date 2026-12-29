import { cfg } from '../../content/config.ts';
import type { Clip } from './clips.ts';
import { curve, type Key, keyed, sway, wave } from './keyframes.ts';
import type { Pose, Vec3 } from './pose.ts';

// Loops for showing off in, on the title screen and after a match. In play nobody stands about like this.
// The hands and feet were worked out to land on hips, knees and the ground, so change such a joint and look close up.

/** The same pose with a little more on some of its joints, for breathing and looking about. */
function moved({ joints, ...body }: Pose, more: Pose['joints']): Pose {
  const both = { ...joints };
  for (const name of Object.keys(more) as (keyof typeof more)[]) {
    const [x, y, z] = joints[name] ?? [0, 0, 0];
    const [dx, dy, dz] = more[name] ?? [0, 0, 0];
    both[name] = [x + dx, y + dy, z + dz];
  }
  return { ...body, joints: both };
}

/** Holds still, glances one way, comes back, glances the other. Goes from -1 to 1. */
const glances = (t: number) => curve([[0, 0], [0.12, 0], [0.22, 1], [0.42, 1], [0.54, 0], [0.66, 0], [0.76, -1], [0.9, -1], [1, 0]], t, true);

const HANDS_ON_HIPS = {
  leftShoulder: [0.63, -0.26, 0.92], leftElbow: [-2.04, 0.12, -0.29],
  rightShoulder: [0.63, 0.26, -0.92], rightElbow: [-2.04, -0.12, 0.29],
} satisfies Partial<Key>;

/** The left foot rolls the ball a little, back and forth. */
const ROLL = 0.018;

function footOnBall(t: number): Pose {
  const roll = sway(t);
  const breath = wave(t, 2);
  const look = glances(t);
  return moved(keyed(0, [{
    at: 0, slide: [-0.02, 0], turn: [0, 0, 0], spine: [-0.06, 0, 0.05], head: [0.02, 0, -0.04], ...HANDS_ON_HIPS,
    leftHip: [-1.84, -0.2, 0.36], leftKnee: [1.64, 0, 0], leftAnkle: [0.25, -0.01, -0.1],
    rightHip: [-0.03, -0.32, -0.22], rightKnee: [0.02, 0, 0], rightAnkle: [0.1, -0.33, 0.25],
  }, { at: 1 }]), {
    spine: [-breath * 0.035, look * 0.05, 0],
    head: [breath * 0.03, look * 0.2, roll * 0.04],
    leftShoulder: [0, 0, breath * 0.05],
    rightShoulder: [0, 0, -breath * 0.05],
    leftHip: [-roll * 0.06, 0, 0],
    leftKnee: [-roll * 0.1, 0, 0],
    leftAnkle: [roll * 0.16, 0, 0],
  });
}

function armsFolded(t: number): Pose {
  const breath = wave(t, 2);
  const look = glances(t);
  return moved(keyed(0, [{
    at: 0, spine: [-0.08, 0, 0], head: [0.04, 0, 0],
    leftHip: [-0.14, -0.03, 0.21], leftKnee: [0.45, 0, 0], leftAnkle: [-0.32, -0.03, -0.21],
    rightHip: [-0.14, 0.03, -0.21], rightKnee: [0.45, 0, 0], rightAnkle: [-0.32, 0.03, 0.21],
    leftShoulder: [-0.83, -0.1, -0.22], leftElbow: [-1.33, -0.31, -1.15],
    rightShoulder: [-0.79, 0.09, 0.24], rightElbow: [-1.24, 0.5, 1.12],
  }, { at: 1 }]), {
    spine: [-breath * 0.05, look * 0.08, 0],
    head: [breath * 0.03, look * 0.32, look * 0.06],
    leftShoulder: [-breath * 0.04, 0, 0],
    rightShoulder: [-breath * 0.04, 0, 0],
  });
}

/** One leg long and one bent, pushing down on it with both hands. */
const stretch = (t: number): Pose => {
  const high = {
    slide: [0.07, -0.02], turn: [0, 0.35, 0], spine: [0.55, 0.1, 0], head: [-0.5, -0.25, 0],
    leftHip: [-1.26, 0.02, 0.16], leftKnee: [1.62, 0, 0], leftAnkle: [-0.36, 0.09, -0.03],
    rightHip: [0.08, -0.46, -0.91], rightKnee: [0, 0, 0], rightAnkle: [0.05, -0.11, 0.91],
    leftShoulder: [-0.22, -0.04, 0.36], leftElbow: [-1.38, 0.5, -0.66],
    rightShoulder: [-0.34, 0.39, 0.14], rightElbow: [-1.03, -0.3, 0.74],
  } satisfies Partial<Key>;
  const low = {
    slide: [0.1, -0.02], turn: [0, 0.35, 0], spine: [0.55, 0.1, 0], head: [-0.46, -0.3, 0.05],
    leftHip: [-1.33, 0.12, 0.07], leftKnee: [1.81, 0, 0], leftAnkle: [-0.51, 0.16, 0.1],
    rightHip: [0.03, -0.48, -1.02], rightKnee: [0, 0, 0], rightAnkle: [0.2, -0.13, 0.95],
    leftShoulder: [-0.26, -0.09, 0.33], leftElbow: [-1.39, 0.52, -0.7],
    rightShoulder: [-0.3, 0.4, 0.03], rightElbow: [-1.15, -0.39, 0.8],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0, ...high }, { at: 0.22, ...low }, { at: 0.36, ...high }, { at: 0.58, ...low }, { at: 1, ...high },
  ], true);
};

/** Hands on knees, leaning in with a grin, from one foot to the other. */
function crouch(t: number): Pose {
  const right = {
    slide: [-0.03, -0.05], spine: [0.72, 0, 0.06], head: [-0.6, 0, -0.06],
    leftHip: [-0.74, -0.09, 0.66], leftKnee: [1.14, 0, 0], leftAnkle: [-0.32, -0.11, -0.53],
    rightHip: [-0.86, 0.06, -0.46], rightKnee: [1.46, 0, 0], rightAnkle: [-0.54, 0.02, 0.33],
    leftShoulder: [0.11, 0.29, 0.59], leftElbow: [-1.4, 0.48, -0.61],
    rightShoulder: [-0.01, -0.18, -0.56], rightElbow: [-1.46, -0.58, 0.7],
  } satisfies Partial<Key>;
  const left = {
    slide: [0.03, -0.05], spine: [0.72, 0, -0.06], head: [-0.6, 0, 0.06],
    leftHip: [-0.86, -0.06, 0.46], leftKnee: [1.46, 0, 0], leftAnkle: [-0.54, -0.02, -0.33],
    rightHip: [-0.74, 0.09, -0.66], rightKnee: [1.14, 0, 0], rightAnkle: [-0.32, 0.11, 0.53],
    leftShoulder: [-0.01, 0.18, 0.56], leftElbow: [-1.46, 0.58, -0.7],
    rightShoulder: [0.11, -0.29, -0.59], rightElbow: [-1.4, -0.48, 0.61],
  } satisfies Partial<Key>;
  return moved(keyed(t, [{ at: 0, ...right }, { at: 0.5, ...left }, { at: 1, ...right }], true), {
    head: [wave(t, 2) * 0.05, glances(t) * 0.16, sway(t, 2) * 0.05],
  });
}

/** Keepy-uppy, one foot and then the other. The ball is on the right foot at 0 and the left at a half. */
const JUGGLE = { out: 0.05, ahead: 0.25, foot: 0.17, high: 0.27 };

function juggle(t: number): Pose {
  const leg = (at: number) => {
    const lifted = curve([[0, 1], [0.1, 0.75], [0.28, 0], [0.72, 0], [0.88, 0.45], [1, 1]], at % 1, true);
    return { hip: -0.12 - lifted * 1.0, knee: 0.24 + lifted * 0.55, ankle: -0.12 + lifted * 0.42 };
  };
  const right = leg(t);
  const left = leg(t + 0.5);
  const side = Math.cos(t * Math.PI * 2);
  return moved(keyed(0, [{
    at: 0, slide: [side * 0.035, 0], spine: [0.06, 0, 0], head: [0.24, 0, 0],
    leftHip: [left.hip, 0, 0.14], leftKnee: [left.knee, 0, 0], leftAnkle: [left.ankle, 0, -0.14],
    rightHip: [right.hip, 0, -0.14], rightKnee: [right.knee, 0, 0], rightAnkle: [right.ankle, 0, 0.14],
    leftShoulder: [0.1, 0, 1.0], leftElbow: [-0.7, 0, 0], rightShoulder: [0.1, 0, -1.0], rightElbow: [-0.7, 0, 0],
  }, { at: 1 }]), {
    spine: [0, side * 0.1, side * -0.1],
    head: [wave(t, 2) * -0.22, side * -0.1, side * 0.06],
    leftShoulder: [side * 0.3, 0, wave(t, 2) * 0.14],
    rightShoulder: [side * -0.3, 0, wave(t, 2) * -0.14],
  });
}

/** Bouncing the ball beside the right foot. It hits the ground at 0 and is under the hand at a half. */
const BOUNCE = { across: -0.25, ahead: 0.17, high: 0.2 };

function bounce(t: number): Pose {
  // The hand rides the ball for the top of its path and waits there for the rest.
  const down = curve([[0, 0.8], [0.22, 1], [0.5, 0], [0.78, 1], [1, 0.8]], t, true);
  return keyed(0, [{
    at: 0, slide: [0.02, -0.03], turn: [0, 0.12, 0], spine: [0.42 + down * 0.05, -0.05, 0.06], head: [-0.36, 0.05, -0.05],
    leftHip: [-0.62, 0, 0.42], leftKnee: [1.05, 0, 0], leftAnkle: [-0.42, 0, -0.36],
    rightHip: [-0.62, 0, -0.42], rightKnee: [1.05, 0, 0], rightAnkle: [-0.42, 0, 0.36],
    leftShoulder: [-0.35, 0, 0.75], leftElbow: [-1.3, 0, 0],
    rightShoulder: [-0.11 + down * 0.03, -0.27 + down * 0.2, -0.8 + down * 0.06],
    rightElbow: [-1.82 + down * 0.49, 0.16 - down * 0.16, -0.35 + down * 0.23],
  }, { at: 1 }]);
}

/** Both fists up, jumping on the spot. */
function cheer(t: number): Pose {
  const top = cfg('animation.leap.cheer');
  const low = {
    spine: [0.22, 0, 0], head: [-0.3, 0, 0],
    leftHip: [-0.8, 0, 0.3], leftKnee: [1.4, 0, 0], leftAnkle: [-0.6, 0, -0.3],
    rightHip: [-0.8, 0, -0.3], rightKnee: [1.4, 0, 0], rightAnkle: [-0.6, 0, 0.3],
    leftShoulder: [0, 0, 1.75], leftElbow: [-1.5, 0, 0.2], rightShoulder: [0, 0, -1.75], rightElbow: [-1.5, 0, -0.2],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0, ...low },
    {
      at: 0.45, air: top, spine: [-0.12, 0, 0], head: [-0.12, 0, 0],
      leftHip: [-0.25, 0, 0.32], leftKnee: [0.7, 0, 0], leftAnkle: [0.6, 0, 0],
      rightHip: [0.1, 0, -0.32], rightKnee: [0.9, 0, 0], rightAnkle: [0.6, 0, 0],
      leftShoulder: [0, 0, 2.5], leftElbow: [-0.25, 0, 0], rightShoulder: [0, 0, -2.5], rightElbow: [-0.25, 0, 0],
    },
    { at: 1, ...low },
  ], true);
}

/** On the ground with arms round the knees. */
const SITTING = {
  slide: [0, -0.12], spine: [0.42, 0, 0],
  leftHip: [-2.26, 0.05, 0.03], leftKnee: [1.68, 0, 0], leftAnkle: [0.57, 0.12, 0.06],
  rightHip: [-2.26, -0.05, -0.03], rightKnee: [1.68, 0, 0], rightAnkle: [0.57, -0.12, -0.06],
  leftShoulder: [-1.44, -0.38, -0.26], leftElbow: [-1.04, 0.35, -1.09],
  rightShoulder: [-1.47, 0.36, 0.31], rightElbow: [-1.11, -0.39, 1.14],
} satisfies Partial<Key>;

/** Sitting with the chin on the knees, low enough to be a sulk and high enough to see the face. */
function sulk(t: number): Pose {
  const sigh = curve([[0, 0], [0.3, 0], [0.45, 1], [0.6, -0.4], [0.8, 0], [1, 0]], t, true);
  return moved(keyed(0, [{ at: 0, ...SITTING, head: [0.02, 0, 0] }, { at: 1 }]), {
    spine: [-sigh * 0.07, 0, 0],
    head: [sigh * 0.05, sway(t) * 0.12, sway(t) * 0.05],
    leftShoulder: [sigh * 0.05, 0, 0],
    rightShoulder: [sigh * 0.05, 0, 0],
  });
}

/** Still sitting, but the head is up again and swinging from side to side. It joins on to `sulk`. */
function lookUp(t: number): Pose {
  return moved(keyed(0, [{ at: 0, ...SITTING, spine: [0.3, 0, 0], head: [-0.3, 0, 0] }, { at: 1 }]), {
    spine: [-wave(t, 2) * 0.04, sway(t) * 0.05, 0],
    head: [wave(t, 2) * 0.05, sway(t) * 0.1, sway(t) * 0.14],
  });
}

/** Up and down like something thrown: 0 at either end and 1 half way. */
const thrown = (t: number) => 4 * t * (1 - t);

export const showClips = {
  footOnBall: {
    label: 'Foot on ball', loop: true, pose: footOnBall,
    ball: (t, radius): Vec3 => [0.15, radius, 0.19 + sway(t) * ROLL],
  },
  armsFolded: { label: 'Arms folded', loop: true, pose: armsFolded },
  stretch: { label: 'Stretch', loop: true, pose: stretch },
  crouch: { label: 'Hands on knees', loop: true, pose: crouch },
  juggle: {
    label: 'Keepy-uppy', loop: true, pose: juggle,
    ball: (t, radius): Vec3 => [
      -Math.cos(t * Math.PI * 2) * JUGGLE.out, JUGGLE.foot + radius + thrown((t * 2) % 1) * JUGGLE.high, JUGGLE.ahead,
    ],
  },
  bounce: {
    label: 'Bounce ball', loop: true, pose: bounce,
    ball: (t, radius): Vec3 => [BOUNCE.across, radius + thrown(t) * BOUNCE.high, BOUNCE.ahead],
  },
  cheer: { label: 'Cheer', loop: true, pose: cheer },
  sulk: { label: 'Sulk', loop: true, pose: sulk },
  lookUp: { label: 'Cheering up', loop: true, pose: lookUp },
} satisfies Record<string, Clip>;
