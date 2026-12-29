import { aboveFloor, floorHeight } from './floor.ts';
import { JOINTS, type JointName, type Pose, type Vec3 } from './pose.ts';

type Joints = Partial<Record<JointName, Vec3>>;

/** Joints that are not mentioned are held as in STANCE. */
export interface Key extends Joints {
  /** When, from 0 to 1. */
  at: number;
  /** Hips this far above standing height, as a fraction of height. Left out, the body rests on the floor. */
  air?: number;
  /** Slides the hips to the body's left and forward. */
  slide?: readonly [left: number, forward: number];
  turn?: Vec3;
}

/** Ready to play: feet apart, knees soft, arms loose. Clips start and end here so they join cleanly. */
export const STANCE = {
  spine: [0.2, 0, 0],
  head: [-0.16, 0, 0],
  leftShoulder: [0.15, 0, 0.55],
  leftElbow: [-1.25, 0, 0],
  rightShoulder: [0.15, 0, -0.55],
  rightElbow: [-1.25, 0, 0],
  leftHip: [-0.55, 0, 0.27],
  leftKnee: [0.95, 0, 0],
  leftAnkle: [-0.4, 0, -0.27],
  rightHip: [-0.55, 0, -0.27],
  rightKnee: [0.95, 0, 0],
  rightAnkle: [-0.4, 0, 0.27],
} satisfies Record<JointName, Vec3>;

const ZERO: Vec3 = [0, 0, 0];

/**
 * Finds the two keys either side of t and one beyond each, and how to flow between them. The line never
 * overshoots a key: it rests at every peak and passes through the points in between without slowing, so
 * close keys snap and far ones float. A loop's last key must equal its first.
 */
function neighbours<T>(keys: readonly (readonly [at: number, value: T])[], t: number, loop: boolean) {
  const key = (index: number) => {
    const found = keys[index];
    if (!found) throw new Error('An animation needs at least two keys');
    return found;
  };
  const last = keys.length - 1;
  let i = 0;
  while (i < last - 1 && t > key(i + 1)[0]) i++;
  const a = key(i);
  const b = key(i + 1);
  const before = i > 0 ? key(i - 1) : loop ? key(last - 1) : a;
  const after = i < last - 1 ? key(i + 2) : loop ? key(1) : b;

  const width = b[0] - a[0];
  const widthBefore = i > 0 ? a[0] - before[0] : key(last)[0] - before[0];
  const widthAfter = i < last - 1 ? after[0] - b[0] : after[0] - key(0)[0];
  const u = Math.min(1, Math.max(0, (t - a[0]) / width));
  const steepness = (s1: number, s2: number) => (s1 * s2 > 0 ? (2 * s1 * s2) / (s1 + s2) : 0);

  return {
    values: [before[1], a[1], b[1], after[1]] as const,
    flow(v0: number, v1: number, v2: number, v3: number): number {
      const slope = (v2 - v1) / width;
      const leaving = steepness((v1 - v0) / widthBefore, slope);
      const arriving = steepness(slope, (v3 - v2) / widthAfter);
      return v1 + (v2 - v1) * u * u * (3 - 2 * u)
        + width * u * (1 - u) * (leaving * (1 - u) - arriving * u);
    },
  };
}

/** Up and back once per loop: 0 at the start and end, 1 half way. */
export const wave = (t: number, times = 1) => (1 - Math.cos(t * times * Math.PI * 2)) / 2;
export const sway = (t: number, times = 1) => Math.sin(t * times * Math.PI * 2);

/** A smooth line through [when, value] points, for a single number. */
export function curve(points: readonly (readonly [at: number, value: number])[], t: number, loop = false): number {
  const { values, flow } = neighbours(points, t, loop);
  return flow(...values);
}

function held(key: Key): Pose {
  const pose: Pose = {
    move: ZERO,
    turn: key.turn ?? ZERO,
    joints: Object.fromEntries(JOINTS.map((name) => [name, key[name] ?? STANCE[name]])),
  };
  return { ...pose, move: [key.slide?.[0] ?? 0, key.air ?? floorHeight(pose), key.slide?.[1] ?? 0] };
}

/** The pose at t between hand-set keys. It starts and ends at rest, unless it is a loop: then the last key must equal the first. */
export function keyed(t: number, keys: readonly Key[], loop = false): Pose {
  const { values, flow } = neighbours(keys.map((key) => [key.at, key]), t, loop);
  const [p0, p1, p2, p3] = [held(values[0]), held(values[1]), held(values[2]), held(values[3])];
  const blend = (part: (pose: Pose) => Vec3 | undefined): Vec3 => {
    const [a, b, c, d] = [part(p0) ?? ZERO, part(p1) ?? ZERO, part(p2) ?? ZERO, part(p3) ?? ZERO];
    return [flow(a[0], b[0], c[0], d[0]), flow(a[1], b[1], c[1], d[1]), flow(a[2], b[2], c[2], d[2])];
  };
  return aboveFloor({
    move: blend((pose) => pose.move),
    turn: blend((pose) => pose.turn),
    joints: Object.fromEntries(JOINTS.map((name) => [name, blend((pose) => pose.joints[name])])),
  });
}

const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, -z];

function otherSide(name: JointName): JointName {
  const other = name.startsWith('left') ? name.replace('left', 'right') : name.replace('right', 'left');
  return JOINTS.find((joint) => joint === other) ?? name;
}

/** The same pose with left and right swapped. */
export function mirrored({ move, turn, joints }: Pose): Pose {
  return {
    move: [-move[0], move[1], move[2]],
    turn: flip(turn),
    joints: Object.fromEntries(JOINTS.map((name) => [name, flip(joints[otherSide(name)] ?? ZERO)])),
  };
}
