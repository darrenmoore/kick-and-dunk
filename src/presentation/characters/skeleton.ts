import { Group } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { fitToFloor } from '../animation/floor.ts';
import { JOINTS, type JointName, type Pose } from '../animation/pose.ts';

export interface Skeleton {
  /** Stands on the ground: the origin is between the feet. The game moves and turns this. */
  root: Group;
  /** The hips. Poses move and turn this; hang the shorts on it. */
  hips: Group;
  joints: Record<JointName, Group>;
  setPose(pose: Pose): void;
}

/**
 * Joints only, nothing visible. Sizes come from cfg('characters.proportions') as fractions of height.
 * `hands` is how many times bigger than bare hands they are.
 */
export function createSkeleton({ height, build, headSize }: Character['body'], hands = 1): Skeleton {
  const p = cfg('characters.proportions');
  const root = new Group();
  const hips = new Group();
  const joints = Object.fromEntries(JOINTS.map((name) => [name, new Group()])) as Record<JointName, Group>;
  const hipHeight = p.hip * height;

  const attach = (parent: Group, name: JointName, x: number, y: number) => {
    joints[name].name = name;
    joints[name].position.set(x * height, y * height, 0);
    parent.add(joints[name]);
  };

  hips.name = 'hips';
  hips.rotation.order = 'YXZ';
  root.add(hips);
  attach(hips, 'spine', 0, 0);
  attach(joints.spine, 'head', 0, p.neck - p.hip);
  joints.head.scale.setScalar(headSize);
  for (const [side, sign] of [['left', 1], ['right', -1]] as const) {
    attach(joints.spine, `${side}Shoulder`, sign * p.shoulderWidth * build, p.shoulder - p.hip);
    attach(joints[`${side}Shoulder`], `${side}Elbow`, 0, -p.upperArm);
    attach(hips, `${side}Hip`, sign * p.hipWidth * build, 0);
    attach(joints[`${side}Hip`], `${side}Knee`, 0, p.knee - p.hip);
    attach(joints[`${side}Knee`], `${side}Ankle`, 0, p.ankle - p.knee);
  }

  function setPose(pose: Pose) {
    const [x, y, z] = fitToFloor(pose, { build, headSize, hands }).move;
    hips.position.set(x * height, hipHeight + y * height, z * height);
    hips.rotation.set(...pose.turn, 'YXZ');
    for (const name of JOINTS) joints[name].rotation.set(...(pose.joints[name] ?? [0, 0, 0]));
  }
  setPose({ move: [0, 0, 0], turn: [0, 0, 0], joints: {} });

  return { root, hips, joints, setPose };
}
