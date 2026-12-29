import { cfg } from '../../content/config.ts';
import type { Pose, Vec3 } from './pose.ts';

// Roughly how far the body reaches around its joints, as fractions of height.
const HEEL = -0.07;
const TOE = 0.125;
const SOLE = 0.05;
const HAND = 0.043;
const KNEE = 0.045;
const SEAT = 0.08;
/** Skin plus the hair or hat on it, in head radii. */
const HEAD = 1.12;

/** What changes how far a body reaches. Clips are made for the plain one. */
export interface Frame { build: number; headSize: number; hands: number }
const PLAIN: Frame = { build: 1, headSize: 1, hands: 1 };

const NONE: Vec3 = [0, 0, 0];

const aboutX = ([x, y, z]: Vec3, a: number): Vec3 =>
  [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const aboutY = ([x, y, z]: Vec3, a: number): Vec3 =>
  [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
const aboutZ = ([x, y, z]: Vec3, a: number): Vec3 =>
  [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];

/** Carries a point from inside a joint to the joint's parent, turning in the same order as the skeleton. */
function outOf([rx, ry, rz]: Vec3 = NONE, [ox, oy, oz]: Vec3, point: Vec3): Vec3 {
  const [x, y, z] = aboutX(aboutY(aboutZ(point, rz), ry), rx);
  return [x + ox, y + oy, z + oz];
}

/** Where move[1] must be for the lowest part of the body to rest exactly on the floor. */
export function floorHeight({ turn, joints }: Pose, { build, headSize, hands }: Frame = PLAIN): number {
  const p = cfg('characters.proportions');
  const headRadius = p.headRadius * headSize;
  const hand = HAND * hands * (1 + (build - 1) * 0.45);
  let lowest = Infinity;
  const touch = (point: Vec3, radius = 0) => {
    const y = aboutX(aboutZ(point, turn[2]), turn[0])[1];
    lowest = Math.min(lowest, y - radius);
  };

  touch(NONE, SEAT * build);
  touch(outOf(joints.spine, NONE, outOf(joints.head, [0, p.neck - p.hip, 0], [0, headRadius, 0])), headRadius * HEAD);
  for (const [side, sign] of [['left', 1], ['right', -1]] as const) {
    const hip: Vec3 = [sign * p.hipWidth * build, 0, 0];
    const knee: Vec3 = [0, p.knee - p.hip, 0];
    const ankle: Vec3 = [0, p.ankle - p.knee, 0];
    touch(outOf(joints[`${side}Hip`], hip, knee), KNEE);
    for (const [across, end] of [[-SOLE, HEEL], [SOLE, HEEL], [-SOLE, TOE], [SOLE, TOE]] as const) {
      const inShin = outOf(joints[`${side}Ankle`], ankle, [across, -p.ankle, end]);
      touch(outOf(joints[`${side}Hip`], hip, outOf(joints[`${side}Knee`], knee, inShin)));
    }
    const shoulder: Vec3 = [sign * p.shoulderWidth * build, p.shoulder - p.hip, 0];
    const inArm = outOf(joints[`${side}Elbow`], [0, -p.upperArm, 0], [0, -p.forearm - 0.02, 0]);
    touch(outOf(joints.spine, NONE, outOf(joints[`${side}Shoulder`], shoulder, inArm)), hand);
  }
  return -lowest - p.hip;
}

/** The floor pushes a body up but never pulls it down, so jumps are left alone. */
export function aboveFloor(pose: Pose): Pose {
  const [x, y, z] = pose.move;
  return { ...pose, move: [x, Math.max(y, floorHeight(pose)), z] };
}

/** The same pose for another body, as far above the floor as it was for the plain one. */
export function fitToFloor(pose: Pose, frame: Frame): Pose {
  const [x, y, z] = pose.move;
  return { ...pose, move: [x, y + floorHeight(pose, frame) - floorHeight(pose), z] };
}
