import { cfg } from '../../content/config.ts';
import type { Clip } from './clips.ts';
import { aboveFloor, floorHeight } from './floor.ts';
import { curve, type Key, keyed, mirrored, STANCE, sway, wave } from './keyframes.ts';
import { JOINTS, type JointName, type Pose, type Vec3 } from './pose.ts';

// What everybody does after a match. The dances are four beats long, so that whoever joins in half a beat late still fits.

type Joints = Partial<Record<JointName, Vec3>>;
interface Body { lift?: number; slide?: readonly [left: number, forward: number]; turn?: Vec3 }

/** Joints as they are now, standing on whatever part is lowest and then `lift` above that. */
function posed(joints: Joints, { lift = 0, slide: [left, forward] = [0, 0], turn = [0, 0, 0] }: Body = {}): Pose {
  const pose: Pose = { move: [left, 0, forward], turn, joints: { ...STANCE, ...joints } };
  return { ...pose, move: [left, floorHeight(pose) + lift, forward] };
}

/** The same on both sides: x as it is, y and z the other way round. */
const both = (name: 'Shoulder' | 'Elbow' | 'Hip' | 'Knee' | 'Ankle', x: number, y = 0, z = 0): Joints =>
  ({ [`left${name}`]: [x, y, z], [`right${name}`]: [x, -y, -z] });

/** Bent by this much, from 0 to 1, with flat feet this far apart. */
const legs = (bend: number, apart = 0.2): Joints => ({
  ...both('Hip', -0.15 - bend * 0.95, 0, apart), ...both('Knee', 0.3 + bend * 1.6), ...both('Ankle', -0.15 - bend * 0.65, 0, -apart),
});

/** Poses one after another, each held still and then left in a snap: `quick` is the share of its time that takes. */
const stepped = (t: number, poses: readonly Omit<Key, 'at'>[], quick: number) => keyed(t, [
  ...poses.flatMap((pose, i) => [{ at: i / poses.length, ...pose }, { at: (i + 1 - quick) / poses.length, ...pose }]),
  { at: 1, ...poses[0] },
], true);

/** Arms at right angles, one up and one down, and a head that turns in steps. */
function robot(t: number): Pose {
  const up = { leftShoulder: [0, 0, 1.5], leftElbow: [0, 0, 1.45] } satisfies Joints;
  const down = { leftShoulder: [0, 0, 1.5], leftElbow: [0, 0, -1.45] } satisfies Joints;
  const rightUp = { rightShoulder: [0, 0, -1.5], rightElbow: [0, 0, -1.45] } satisfies Joints;
  const rightDown = { rightShoulder: [0, 0, -1.5], rightElbow: [0, 0, 1.45] } satisfies Joints;
  const ahead = { ...both('Shoulder', -0.55, 0, 0.12), ...both('Elbow', -1.05) };
  const straight = { spine: [0, 0, 0], head: [0, 0, 0], ...legs(0, 0.16) } satisfies Joints;
  const low = { spine: [0.1, 0, 0], head: [-0.05, 0, 0], ...legs(0.35, 0.22) } satisfies Joints;
  return stepped(t, [
    { ...straight, ...up, ...rightDown, spine: [0, 0.3, 0.12], head: [0, 0.35, 0.12] },
    { ...low, ...ahead, spine: [0.1, 0.45, 0], head: [-0.05, -0.45, 0] },
    { ...straight, ...down, ...rightUp, spine: [0, -0.3, -0.12], head: [0, -0.35, -0.12] },
    { ...low, ...ahead, spine: [0.1, -0.45, 0], head: [-0.05, 0.45, 0] },
  ], 0.3);
}

/** Elbows out and flapping, twice a beat, knees knocking, and a peck with the head on every beat. */
function chicken(t: number): Pose {
  const flap = wave(t, 8);
  const peck = wave(t, 4);
  const side = sway(t);
  return posed({
    ...legs(0.3 + peck * 0.35, 0.05 + flap * 0.3),
    spine: [0.36 + peck * 0.1, side * 0.3, 0], head: [-0.55 + peck * 0.26, side * 0.1, side * 0.14],
    ...both('Shoulder', 0.15, 0, 0.75 + flap * 0.85), ...both('Elbow', -2.1, 0, -0.35),
  }, { slide: [side * 0.05, -0.05], turn: [0, side * 0.25, 0] });
}

/** One finger to the sky and down across to the other hip, two beats for each arm. */
function disco(t: number): Pose {
  const half = (u: number) => {
    // Up on the beat, down on the next.
    const up = curve([[0, 0], [0.12, 1], [0.42, 1], [0.62, 0], [1, 0]], u);
    const hip = Math.sin(u * Math.PI * 2);
    return posed({
      ...legs(0.18 + (1 - up) * 0.25, 0.3),
      spine: [0.02, -0.25 + up * 0.5, -0.05 + up * 0.22], head: [-0.05 - up * 0.12, 0.15 - up * 0.5, 0.05 + up * 0.18],
      rightShoulder: [-0.75 + up * 0.7, 0, 0.35 - up * 2.75], rightElbow: [-0.55 + up * 0.45, 0, 0.35 - up * 0.35],
      leftShoulder: [0.63, -0.26, 0.92], leftElbow: [-2.04, 0.12, -0.29],
    }, { slide: [0.045 * hip, 0], turn: [0, 0, 0.05 * hip] });
  };
  // Hands change over where both are low.
  const swap = curve([[0, 0], [0.06, 1], [0.44, 1], [0.5, 0], [1, 0]], t);
  const [one, two] = [half((t * 2) % 1), mirrored(half((t * 2) % 1))];
  const low = posed({ ...legs(0.45, 0.3), spine: [0.15, 0, 0], head: [-0.1, 0, 0], ...both('Shoulder', -0.2, 0, 0.75), ...both('Elbow', -1.5, 0, -0.4) });
  const swapBack = curve([[0, 0], [0.5, 0], [0.56, 1], [0.94, 1], [1, 0]], t);
  return t < 0.5 ? between(low, one, swap) : between(low, two, swapBack);
}

/** Straight arms swinging past the hips to one side and back, one in front and one behind, with the hips going the other way. */
function floss(now: number): Pose {
  // From the end of a swing, where everything is still for a moment.
  const t = now + 1 / 16;
  const swing = sway(t, 4);
  const front = Math.cos(t * Math.PI * 2 * 2);
  return posed({
    ...legs(0.12 + wave(t, 8) * 0.3, 0.26),
    spine: [0.12, -swing * 0.2, -swing * 0.24], head: [-0.05, swing * 0.18, swing * 0.3],
    leftShoulder: [front * 0.5, 0, 0.36 + swing * 0.95], leftElbow: [-0.1, 0, 0],
    rightShoulder: [-front * 0.5, 0, -0.36 + swing * 0.95], rightElbow: [-0.1, 0, 0],
  }, { slide: [-swing * 0.13, 0], turn: [0, 0, swing * 0.15] });
}

/** Feet together, hands stuck out, waddling from one foot to the other, and a proud little hop. */
function penguin(t: number): Pose {
  const tip = sway(t, 2);
  const hop = curve([[0, 0], [0.76, 0], [0.86, 1], [0.96, 0], [1, 0]], t, true);
  const step = (lifted: number): [hip: number, knee: number] => [-0.05 - lifted * 0.35, 0.1 + lifted * 0.6];
  const [leftHip, leftKnee] = step(Math.max(0, -tip) ** 2);
  const [rightHip, rightKnee] = step(Math.max(0, tip) ** 2);
  return posed({
    spine: [-0.08, 0, tip * 0.06], head: [-0.05 - hop * 0.15, tip * 0.25, -tip * 0.1],
    leftHip: [leftHip, 0.25, 0.05], leftKnee: [leftKnee, 0, 0], leftAnkle: [-0.05, 0.2, -0.05],
    rightHip: [rightHip, -0.25, -0.05], rightKnee: [rightKnee, 0, 0], rightAnkle: [-0.05, -0.2, 0.05],
    ...both('Shoulder', 0.12, 0, 0.5 + hop * 0.9), ...both('Elbow', -0.1, 0, 0.75 + wave(t, 8) * 0.25),
  }, { lift: hop * cfg('animation.leap.penguin'), turn: [0, tip * 0.12, tip * 0.17] });
}

/** Strumming hard with the head going, and every fourth beat one arm thrown up with a kick. */
function airGuitar(t: number): Pose {
  const strum = sway(t, 8);
  const nod = wave(t, 4);
  const big = curve([[0, 0], [0.7, 0], [0.82, 1], [0.92, 1], [1, 0]], t, true);
  const calm = 1 - big;
  return posed({
    spine: [-0.18 + nod * 0.2 * calm - big * 0.1, 0.12, 0.1], head: [0.1 + nod * 0.28 * calm - big * 0.2, -0.1, -0.1],
    ...legs(0.32 + nod * 0.12, 0.42),
    rightHip: [-0.5 - nod * 0.1 - big * 0.75, 0, -0.42], rightKnee: [0.81 + nod * 0.19 - big * 0.1, 0, 0],
    // One hand up the neck of it, the other on the strings.
    leftShoulder: [-0.45, 0, 1.15 + nod * 0.1], leftElbow: [-1.15, 0, 0.3],
    rightShoulder: [-0.32 * calm, 0, -0.35 - big * 2.15], rightElbow: [(-1.35 + strum * 0.32) * calm - 0.1, 0, 0.55 * calm],
  }, { turn: [-0.08, -0.25, 0] });
}

/** The whole body screwing round from side to side, down to the ground and up again, one arm high and the other low. */
function twist(t: number): Pose {
  const round = sway(t, 2);
  const low = wave(t, 1);
  return posed({
    ...legs(0.1 + low * 0.85, 0.24),
    spine: [0.12 + low * 0.12, -round * 0.35, -round * 0.2], head: [-0.16 - low * 0.12, -round * 0.4, round * 0.16],
    leftShoulder: [-0.15, 0, 1.35 + round * 0.85], leftElbow: [-0.75, 0, 0.25],
    rightShoulder: [-0.15, 0, -1.35 + round * 0.85], rightElbow: [-0.75, 0, -0.25],
  }, { slide: [round * 0.07, -low * 0.03], turn: [0, round * 0.95, 0] });
}

/** Arms and legs out wide in the air, and together on the ground. */
function starJumps(t: number): Pose {
  const wide = wave(t, 2);
  const bend = curve([[0, 0.65], [0.12, 0.1], [0.38, 0.1], [0.5, 0.65], [0.62, 0.1], [0.88, 0.1], [1, 0.65]], t, true);
  return posed({
    ...both('Hip', -0.15 - bend * 0.95, 0, 0.1 + wide * 0.55), ...both('Knee', 0.2 + bend * 1.6), ...both('Ankle', -0.1 - bend * 0.65 + wide * 0.5, 0, -0.1),
    spine: [0.12 - wide * 0.15, 0, 0], head: [-0.12, 0, 0],
    ...both('Shoulder', 0, 0, 0.7 + wide * 1.6), ...both('Elbow', -0.5 + wide * 0.4),
  }, { lift: wide * cfg('animation.leap.starJumps') });
}

/** Hands meeting in front of the chest, for whoever is glad for somebody else. */
function clap(t: number): Pose {
  const open = wave(t, 4);
  const side = sway(t);
  return posed({
    ...legs(0.12 + open * 0.06, 0.2),
    spine: [0.04, side * 0.08, side * 0.05], head: [0.0, side * 0.12, side * 0.08],
    ...both('Shoulder', -0.62, 0, 0.02 + open * 0.5), ...both('Elbow', -1.05, 0, -0.42 + open * 0.3),
  }, { slide: [side * 0.02, 0] });
}

/** Sliding along on both knees, leaning back, arms wide. */
function kneeSlide(t: number): Pose {
  const shake = sway(t, 2);
  return posed({
    spine: [-0.16, 0, shake * 0.06], head: [-0.02, 0, shake * 0.1],
    ...both('Hip', -0.12, 0, 0.3), ...both('Knee', 1.72), ...both('Ankle', 1.1),
    ...both('Shoulder', 0.1, 0, 1.95 + wave(t, 2) * 0.18), ...both('Elbow', -0.35, 0, 0.35),
  }, { turn: [-0.1, 0, 0] });
}

/** Both arms round something big over the head, bouncing with it. */
function liftUp(t: number): Pose {
  const down = wave(t, 2);
  const side = sway(t);
  return posed({
    ...legs(0.1 + down * 0.3, 0.32),
    spine: [-0.05, side * 0.12, side * 0.05], head: [-0.04, side * 0.1, 0],
    ...both('Shoulder', 0, 0, 2.62), ...both('Elbow', -0.1, 0, 0.12),
  }, { slide: [side * 0.03, 0] });
}

/** Hanging from one hand, feet paddling, the other hand waving. */
function hangOn(t: number): Pose {
  const kick = sway(t, 2);
  return posed({
    spine: [0.02, 0, 0.14], head: [0.02, 0.1 * sway(t), 0.2],
    rightShoulder: [0, 0, -2.5], rightElbow: [-0.06, 0, -0.1],
    leftShoulder: [-0.1, 0, 1.9 + wave(t, 2) * 0.35], leftElbow: [-0.3, 0, 0.5 + sway(t, 4) * 0.4],
    leftHip: [-0.3 + kick * 0.35, 0, 0.16], leftKnee: [0.55 - kick * 0.3, 0, 0], leftAnkle: [0.5, 0, 0],
    rightHip: [-0.3 - kick * 0.35, 0, -0.16], rightKnee: [0.55 + kick * 0.3, 0, 0], rightAnkle: [0.5, 0, 0],
  }, { turn: [0, 0, 0.08 + sway(t) * 0.06] });
}

/** One arm waving high, to somebody a long way off. */
function waveHello(t: number): Pose {
  const side = sway(t);
  return posed({
    ...legs(0.1 + wave(t, 2) * 0.15, 0.22),
    spine: [0, side * 0.12, 0.08], head: [-0.04, side * 0.2, 0.08],
    leftShoulder: [0, 0, 2.35 + sway(t, 4) * 0.28], leftElbow: [-0.1, 0, 0.1 + sway(t, 4) * 0.3],
    rightShoulder: [0.1, 0, -0.5], rightElbow: [-1.1, 0, 0],
  }, { slide: [side * 0.02, 0] });
}

/** Flat on the back like a star, looking up. */
function starfish(t: number): Pose {
  const breath = wave(t);
  const wag = sway(t, 2);
  return posed({
    spine: [0.04 + breath * 0.03, 0, 0], head: [0.12, sway(t) * 0.1, sway(t) * 0.08],
    leftShoulder: [0, 0, 1.75], leftElbow: [0, 0, 0.2], rightShoulder: [0, 0, -1.75], rightElbow: [0, 0, -0.2],
    leftHip: [0.05, 0, 0.42 + wag * 0.03], leftKnee: [0.1, 0, 0], leftAnkle: [0.1, 0, wag * 0.2],
    rightHip: [0.05, 0, -0.42 + wag * 0.03], rightKnee: [0.1, 0, 0], rightAnkle: [0.1, 0, wag * 0.2],
  }, { turn: [-1.52, 0, 0] });
}

/** Flat on the back, holding the tummy with laughter, feet drumming in the air. */
function giggle(t: number): Pose {
  const drum = sway(t, 3);
  const shake = sway(t, 6);
  return posed({
    spine: [0.12 + shake * 0.05, 0, sway(t) * 0.1], head: [0.1 + shake * 0.05, sway(t) * 0.18, sway(t) * 0.16],
    ...both('Shoulder', -0.5 + shake * 0.06, 0, 0.75), ...both('Elbow', -1.5, 0, -0.9),
    leftHip: [-0.75 + drum * 0.5, 0, 0.3], leftKnee: [0.75 - drum * 0.35, 0, 0], leftAnkle: [0.3, 0, 0],
    rightHip: [-0.75 - drum * 0.5, 0, -0.3], rightKnee: [0.75 + drum * 0.35, 0, 0], rightAnkle: [0.3, 0, 0],
  }, { turn: [-1.5, 0, sway(t) * 0.05] });
}

const TUCKED = {
  ...both('Hip', -1.9, 0, 0.15), ...both('Knee', 2.2), ...both('Ankle', 0.3),
  ...both('Shoulder', -1.1, 0, 0.3), ...both('Elbow', -0.9), spine: [0.55, 0, 0], head: [0.05, 0, 0],
} satisfies Joints;

/** A somersault backwards. The whole turn is made in the air. */
function backflip(t: number, lifted = false): Pose {
  const top = lifted ? 0 : cfg('animation.leap.backflip');
  const crouch = { ...legs(0.75, 0.25), spine: [0.6, 0, 0], head: [-0.45, 0, 0], ...both('Shoulder', 1.0, 0, 0.5), ...both('Elbow', -0.3) } satisfies Joints;
  const pose = keyed(t, [
    { at: 0 },
    { at: 0.18, ...crouch },
    { at: 0.3, air: top * 0.45, ...legs(-0.1, 0.12), spine: [-0.2, 0, 0], head: [-0.2, 0, 0], ...both('Shoulder', -2.4, 0, 0.5), ...both('Elbow', -0.2) },
    { at: 0.5, air: top, ...TUCKED },
    { at: 0.68, air: top * 0.45, ...legs(0.1, 0.2), ...both('Shoulder', 0, 0, 1.6), ...both('Elbow', -0.3) },
    { at: 0.8, ...legs(0.7, 0.28), spine: [0.5, 0, 0], head: [-0.35, 0, 0], ...both('Shoulder', 0.2, 0, 1.2), ...both('Elbow', -0.3) },
    { at: 1 },
  ]);
  const round = -Math.PI * 2 * curve([[0.27, 0], [0.7, 1]], Math.min(0.7, Math.max(0.27, t)));
  // Half way round, the other way about is the same, and joins on to whatever comes next.
  return { ...pose, turn: [round < -Math.PI ? round + Math.PI * 2 : round, 0, 0] };
}

/** A hand up to somebody on the left, a slap, and a shake of the fingers. */
const highFive = (t: number): Pose => keyed(t, [
  { at: 0 },
  {
    at: 0.28, ...legs(0.35, 0.25), spine: [0.15, -0.3, 0], head: [-0.1, 0.35, 0],
    leftShoulder: [0.7, 0, 1.5], leftElbow: [-0.9, 0, 0], rightShoulder: [0.1, 0, -0.6], rightElbow: [-1.2, 0, 0],
  },
  {
    at: 0.46, air: cfg('animation.leap.highFive'), ...legs(-0.05, 0.12), spine: [-0.05, 0.3, 0.1], head: [-0.1, 0.35, -0.05],
    leftShoulder: [-0.7, 0, 2.15], leftElbow: [-0.1, 0, 0], rightShoulder: [0.4, 0, -0.9], rightElbow: [-1.0, 0, 0],
  },
  {
    at: 0.62, ...legs(0.25, 0.22), spine: [0.05, 0.1, 0.1], head: [-0.1, 0.35, 0],
    leftShoulder: [-0.3, 0, 1.9], leftElbow: [-0.5, 0, 0], rightShoulder: [0.2, 0, -0.7], rightElbow: [-1.2, 0, 0],
  },
  { at: 1 },
]);

/** A pose on the way from one to another, never in the ground. */
function between(from: Pose, to: Pose, amount: number): Pose {
  const mid = (a: Vec3 = [0, 0, 0], b: Vec3 = [0, 0, 0]): Vec3 =>
    [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount];
  return aboveFloor({
    move: mid(from.move, to.move), turn: mid(from.turn, to.turn),
    joints: Object.fromEntries(JOINTS.map((name) => [name, mid(from.joints[name], to.joints[name])])),
  });
}

export const partyClips = {
  robot: { label: 'Robot', loop: true, pose: robot },
  chicken: { label: 'Chicken dance', loop: true, pose: chicken },
  disco: { label: 'Disco', loop: true, pose: disco },
  floss: { label: 'Floss', loop: true, pose: floss },
  penguin: { label: 'Penguin', loop: true, pose: penguin },
  airGuitar: { label: 'Air guitar', loop: true, pose: airGuitar },
  twist: { label: 'Twist', loop: true, pose: twist },
  starJumps: { label: 'Star jumps', loop: true, pose: starJumps },
  clap: { label: 'Clap', loop: true, pose: clap },
  waveHello: { label: 'Wave', loop: true, pose: waveHello },
  kneeSlide: { label: 'Knee slide', loop: true, pose: kneeSlide },
  liftUp: { label: 'Lift the cup', loop: true, pose: liftUp },
  hangOn: { label: 'Hang on', loop: true, pose: hangOn },
  starfish: { label: 'Starfish', loop: true, pose: starfish },
  giggle: { label: 'Laughing on the floor', loop: true, pose: giggle },
  backflip: { label: 'Backflip', loop: false, pose: backflip },
  highFive: { label: 'High five', loop: false, pose: highFive },
  highFiveRight: { label: 'High five, right hand', loop: false, pose: (t) => mirrored(highFive(t)) },
} satisfies Record<string, Clip>;
