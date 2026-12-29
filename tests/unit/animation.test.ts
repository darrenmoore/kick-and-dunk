import { MathUtils, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { createAnimator } from '../../src/presentation/animation/animator.ts';
import { type ClipId, clips } from '../../src/presentation/animation/clips.ts';
import { createGoalDance, GOAL_DANCES } from '../../src/presentation/animation/goal_dance.ts';
import { moveClips } from '../../src/presentation/animation/move_clips.ts';
import { JOINTS, type Pose, REST } from '../../src/presentation/animation/pose.ts';
import { createSkeleton } from '../../src/presentation/characters/skeleton.ts';
import { lookOf } from '../../src/presentation/match/move_looks.ts';

const ids = Object.keys(clips) as ClipId[];
const loops = ids.filter((id) => clips[id].loop);
const oneShots = ids.filter((id) => !clips[id].loop);
const steps = (count: number) => Array.from({ length: count + 1 }, (_, i) => i / count);

const numbers = (pose: Pose) =>
  [pose.move, pose.turn, ...JOINTS.map((name) => pose.joints[name] ?? [0, 0, 0])].flat();
const biggestChange = (a: Pose, b: Pose) => {
  const before = numbers(a);
  return Math.max(...numbers(b).map((value, i) => Math.abs(value - (before[i] ?? 0))));
};

function watchedAnimator() {
  const seen = { pose: REST };
  const animator = createAnimator((pose) => { seen.pose = pose; });
  animator.update(0);
  return { animator, seen };
}

it.each(ids)('%s is a real pose all the way through', (id) => {
  expect(steps(50).flatMap((t) => numbers(clips[id].pose(t))).every(Number.isFinite)).toBe(true);
});

it.each(loops)('%s ends where it begins, without a hitch', (id) => {
  const { pose } = clips[id];
  expect(biggestChange(pose(1), pose(0))).toBeLessThan(0.001);

  // Speed on each side of the join, in radians (or body heights) per loop.
  const tiny = 1e-4;
  const speed = (from: number) => {
    const before = numbers(pose(from));
    return numbers(pose(from + tiny)).map((value, i) => (value - (before[i] ?? 0)) / tiny);
  };
  const leaving = speed(0);
  expect(Math.max(...speed(1 - tiny).map((v, i) => Math.abs(v - (leaving[i] ?? 0))))).toBeLessThan(0.5);
});

it.each(oneShots)('%s starts and ends standing like idle', (id) => {
  expect(biggestChange(clips[id].pose(0), clips.idle.pose(0))).toBeLessThan(0.05);
  expect(biggestChange(clips[id].pose(1), clips.idle.pose(0))).toBeLessThan(0.05);
});

it.each(['idle', 'run', 'hold', 'carry'] as const)('%s keeps the feet out of the ground', (id) => {
  const height = 1.35;
  const { root, joints, setPose } = createSkeleton({ height, build: 1.4, headSize: 1 });
  const sole = -cfg('characters.proportions.ankle') * height;
  const lowest = steps(60).map((t) => {
    setPose(clips[id].pose(t));
    root.updateMatrixWorld(true);
    const soles = [joints.leftAnkle, joints.rightAnkle].flatMap((ankle) =>
      [-0.05, 0.1].map((z) => ankle.localToWorld(new Vector3(0, sole, z * height)).y));
    return Math.min(...soles);
  });

  expect(Math.min(...lowest)).toBeGreaterThan(-0.02);
  expect(Math.min(...lowest)).toBeLessThan(0.02);
});

it('moves smoothly into a new clip, even when interrupted half way through a blend', () => {
  const { animator, seen } = watchedAnimator();
  const tick = 1 / 240;
  const jumps: number[] = [];
  const watch = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      const before = seen.pose;
      animator.update(tick);
      jumps.push(biggestChange(before, seen.pose));
    }
  };
  const halfBlend = Math.round(cfg('animation.blendSeconds') / 2 / tick);

  watch(20);
  animator.play('run');
  watch(halfBlend);
  animator.play('dive');
  watch(halfBlend);
  animator.play('celebrate');
  watch(240);

  // The quickest limb turns about 0.1 radians in this time; cutting straight to a clip is over 1.
  expect(Math.max(...jumps)).toBeLessThan(0.2);
  expect(animator.current).toBe('celebrate');
});

it.each(oneShots)('%s finishes, holds its last pose and can be played again', (id) => {
  const { animator, seen } = watchedAnimator();
  const length = cfg(`animation.seconds.${id}`);

  animator.play(id);
  animator.update(length * 0.5);
  expect(animator.finished).toBe(false);
  animator.update(length);
  expect(animator.finished).toBe(true);
  animator.update(5);
  expect(biggestChange(seen.pose, clips[id].pose(1))).toBeLessThan(0.001);

  animator.play(id);
  expect(animator.finished).toBe(false);
  animator.update(length * 0.5);
  expect(biggestChange(seen.pose, clips[id].pose(0.5))).toBeLessThan(0.001);
});

it.each(['jump', 'catch', 'dunk'] as const)('%s adds no height of its own when the game lifts the player', (id) => {
  const highest = (lifted: boolean) => Math.max(...steps(60).map((t) => clips[id].pose(t, lifted).move[1]));

  expect(highest(false)).toBeGreaterThan(0.4);
  expect(highest(true)).toBeLessThan(0.1);
});

it('runs faster or slower without changing how long it takes to join clips', () => {
  const { animator, seen } = watchedAnimator();
  animator.play('run');
  animator.update(cfg('animation.seconds.run') / 4, 2);

  expect(animator.share).toBeCloseTo(0.5);
  expect(biggestChange(seen.pose, clips.run.pose(0.5))).toBeLessThan(0.001);
});

it('carries on when a playing loop is asked for again', () => {
  const { animator, seen } = watchedAnimator();
  const length = cfg('animation.seconds.run');
  animator.play('run');
  animator.update(length * 2.25);
  animator.play('run');
  animator.update(length * 0.25);

  expect(biggestChange(seen.pose, clips.run.pose(0.5))).toBeLessThan(0.001);
});

it('copes with a very long time step', () => {
  const { animator, seen } = watchedAnimator();
  animator.play('run');
  animator.update(1e6);

  expect(numbers(seen.pose).every(Number.isFinite)).toBe(true);
});

it('stays where it is when time goes backwards', () => {
  const poseAfter = (seconds: number) => {
    const { animator, seen } = watchedAnimator();
    animator.play('run');
    animator.update(cfg('animation.seconds.run') * 1.4);
    animator.update(seconds);
    return seen.pose;
  };

  expect(biggestChange(poseAfter(-1), poseAfter(0))).toBeLessThan(1e-9);
});

it('keeps a keeper with a big build, head and gloves out of the ground in a dive', () => {
  const height = 1.5;
  const headSize = 1.25;
  const gloves = 1.4;
  const { root, joints, setPose } = createSkeleton({ height, build: 1.4, headSize }, gloves);
  const { headRadius, forearm } = cfg('characters.proportions');
  const lowest = steps(40).map((t) => {
    setPose(clips.dive.pose(t));
    root.updateMatrixWorld(true);
    const head = joints.head.localToWorld(new Vector3(0, headRadius * height, 0)).y - headRadius * headSize * height;
    const fists = [joints.leftElbow, joints.rightElbow].map((elbow) =>
      elbow.localToWorld(new Vector3(0, -forearm * height, 0)).y - 0.04 * gloves * height);
    return Math.min(head, ...fists);
  });

  expect(Math.min(...lowest)).toBeGreaterThan(-0.01);
});

it.each(Object.keys(moveClips) as ClipId[])('%s keeps the feet, the hands and the head out of the ground', (id) => {
  const height = 1.35;
  const { root, joints, setPose } = createSkeleton({ height, build: 1.4, headSize: 1 });
  const { headRadius, forearm, ankle } = cfg('characters.proportions');
  const lowest = steps(60).map((t) => {
    setPose(clips[id].pose(t));
    root.updateMatrixWorld(true);
    const head = joints.head.localToWorld(new Vector3(0, headRadius * height, 0)).y - headRadius * height;
    const soles = [joints.leftAnkle, joints.rightAnkle].flatMap((at) => [-0.05, 0.1].map((z) => at.localToWorld(new Vector3(0, -ankle * height, z * height)).y));
    const fists = [joints.leftElbow, joints.rightElbow].map((at) => at.localToWorld(new Vector3(0, -forearm * height, 0)).y - 0.04 * height);
    return Math.min(head, ...soles, ...fists);
  });
  expect(Math.min(...lowest)).toBeGreaterThan(-0.03);
});

it('has every clip that a move asks for', () => {
  const asked = Object.entries(cfg('moves')).flatMap(([id, { clip }]) => [clip, ...(lookOf(id).clips ?? [])]);
  expect(asked.filter((id) => !Object.hasOwn(clips, id))).toEqual([]);
});

it('comes out of a spin the short way round', () => {
  const { animator, seen } = watchedAnimator();
  animator.play('dodge');
  let before = 0;
  let turned = 0;
  // By now it has gone most of the way round, and only the rest of it is left to do.
  const length = cfg('animation.seconds.dodge');
  const at = steps(100).find((t) => Math.abs(clips.dodge.pose(t).turn[1]) > Math.PI * 1.5) ?? 1;
  animator.update(length * at);
  before = seen.pose.turn[1];
  animator.play('run');
  for (let i = 0; i < 60; i++) {
    animator.update(1 / 120);
    turned += Math.abs(MathUtils.euclideanModulo(seen.pose.turn[1] - before + Math.PI, Math.PI * 2) - Math.PI);
    before = seen.pose.turn[1];
  }
  expect(turned).toBeGreaterThan(0.2);
  expect(turned).toBeLessThan(Math.PI * 0.75);
});

it('has another dance after every goal, and one is the same until the next goes in', () => {
  const dance = createGoalDance();
  const seen = Array.from({ length: GOAL_DANCES.length }, () => [dance(true), dance(false)] as const);
  expect(seen.every(([first, later]) => first === later && clips[first].loop)).toBe(true);
  expect(new Set(seen.map(([first]) => first)).size).toBe(GOAL_DANCES.length);
});
