import { cfg } from '../../content/config.ts';
import type { Clip } from './clips.ts';
import { curve, type Key, keyed } from './keyframes.ts';
import type { Pose } from './pose.ts';

/**
 * The moves. Each has to be known at a glance on a television across the room, so each has one shape that nothing else has: lying in the air with
 * a leg right out, upside down, bent like a bow. The rest of the clip only leads to it and away from it.
 *
 * In a match, `contact` in the move's file says when the ball is hit. All the clips that take turns for one move share it.
 */

/** Deep bend with flat feet: wind-up and landing. */
const BEND = {
  leftHip: [-1.15, 0, 0.3], leftKnee: [1.95, 0, 0], leftAnkle: [-0.8, 0, -0.3],
  rightHip: [-1.15, 0, -0.3], rightKnee: [1.95, 0, 0], rightAnkle: [-0.8, 0, 0.3],
} satisfies Partial<Key>;

const LAND = {
  ...BEND, spine: [0.5, 0, 0], head: [-0.35, 0, 0],
  leftShoulder: [0.2, 0, 1.2], leftElbow: [-0.3, 0, 0], rightShoulder: [0.2, 0, -1.2], rightElbow: [-0.3, 0, 0],
} satisfies Partial<Key>;

const FULL = Math.PI * 2;
/** A whole turn is the same as none. So a clip that goes all the way round ends like one that has not turned, and joins on to anything. */
const round = (angle: number) => angle - FULL * Math.round(angle / FULL);
const turnedBy = (pose: Pose, x: number, y: number): Pose =>
  ({ ...pose, turn: [round(pose.turn[0] + x), round(pose.turn[1] + y), pose.turn[2]] });

/** Rocket Kick. She floats up, coils, and lies back in the air with the right leg out like a rocket. */
const rocket = (t: number) => {
  const top = cfg('animation.leap.rocket');
  const COILED = {
    turn: [0.12, -0.75, -0.1], spine: [0.15, -0.5, 0], head: [-0.15, 1.05, 0],
    leftShoulder: [-1.35, 0, 0.9], leftElbow: [-0.35, 0, 0], rightShoulder: [0.9, 0, -1.3], rightElbow: [-0.4, 0, 0],
    leftHip: [-1.0, 0, 0.2], leftKnee: [1.5, 0, 0], leftAnkle: [0.4, 0, 0],
    rightHip: [1.05, 0, -0.35], rightKnee: [1.75, 0, 0], rightAnkle: [0.7, 0, 0],
  } satisfies Partial<Key>;
  const FLYING = {
    turn: [-1.15, 0.3, 0.12], spine: [0.2, 0.25, 0], head: [0.75, -0.35, 0],
    leftShoulder: [0.25, 0, 1.6], leftElbow: [-0.3, 0, 0], rightShoulder: [0.75, 0, -1.25], rightElbow: [-0.3, 0, 0],
    leftHip: [-1.35, 0, 0.35], leftKnee: [2.1, 0, 0], leftAnkle: [0.4, 0, 0],
    rightHip: [-0.55, 0, 0.05], rightKnee: [0.02, 0, 0], rightAnkle: [0.75, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.1, ...BEND, spine: [0.55, -0.2, 0], head: [-0.4, 0.2, 0], leftShoulder: [0.6, 0, 1.1], leftElbow: [-0.3, 0, 0], rightShoulder: [0.6, 0, -1.1], rightElbow: [-0.3, 0, 0] },
    { at: 0.28, air: top * 0.8, ...COILED },
    { at: 0.46, air: top, ...COILED, turn: [0.18, -1.0, -0.12], rightHip: [1.25, 0, -0.35] },
    { at: 0.55, air: top, ...FLYING },
    { at: 0.72, air: top * 0.8, ...FLYING, turn: [-1.05, 0.65, 0.2], rightHip: [-0.8, 0, 0.1] },
    { at: 0.88, ...LAND },
    { at: 1 },
  ]);
};

/** Bicycle Kick. Turns her back to the goal, kicks the ball over her own head, and goes on round to her feet. */
const bicycle = (t: number, lifted = false) => {
  const top = lifted ? 0.1 : 0.1 + cfg('animation.leap.bicycle');
  const pose = keyed(t, [
    { at: 0 },
    {
      at: 0.16, air: top * 0.6, spine: [-0.1, 0, 0], head: [0, 0, 0],
      leftShoulder: [-1.9, 0, 0.9], leftElbow: [-0.3, 0, 0], rightShoulder: [-1.9, 0, -0.9], rightElbow: [-0.3, 0, 0],
      leftHip: [-1.6, 0, 0.1], leftKnee: [0.7, 0, 0], leftAnkle: [0.5, 0, 0], rightHip: [-0.1, 0, -0.1], rightKnee: [1.3, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    {
      at: 0.4, air: top, spine: [0.1, 0, 0], head: [0.45, 0, 0],
      leftShoulder: [0.1, 0, 1.5], leftElbow: [-0.25, 0, 0], rightShoulder: [0.1, 0, -1.5], rightElbow: [-0.25, 0, 0],
      leftHip: [-0.1, 0, 0.25], leftKnee: [1.3, 0, 0], leftAnkle: [0.6, 0, 0], rightHip: [-1.25, 0, -0.05], rightKnee: [0.02, 0, 0], rightAnkle: [0.4, 0, 0],
    },
    {
      at: 0.58, air: top, spine: [0.35, 0, 0], head: [0.2, 0, 0],
      leftShoulder: [-0.4, 0, 1.3], leftElbow: [-0.4, 0, 0], rightShoulder: [-0.4, 0, -1.3], rightElbow: [-0.4, 0, 0],
      leftHip: [-1.3, 0, 0.2], leftKnee: [1.6, 0, 0], leftAnkle: [0.4, 0, 0], rightHip: [-1.5, 0, -0.1], rightKnee: [1.2, 0, 0], rightAnkle: [0.4, 0, 0],
    },
    { at: 0.84, ...LAND },
    { at: 1 },
  ]);
  const back = curve([[0, 0], [0.12, 0], [0.4, -2.15], [0.8, -FULL], [1, -FULL]], t);
  const about = curve([[0, 0], [0.22, Math.PI], [0.7, Math.PI], [1, FULL]], t);
  return turnedBy(pose, back, about);
};

/** Header. Bent back like a bow, heels up behind, then everything snaps forward. */
const header = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.header');
  return keyed(t, [
    { at: 0 },
    { at: 0.1, ...BEND, spine: [0.4, 0, 0], leftShoulder: [0.8, 0, 0.7], leftElbow: [-0.3, 0, 0], rightShoulder: [0.8, 0, -0.7], rightElbow: [-0.3, 0, 0] },
    {
      at: 0.3, air: top * 0.9, turn: [-0.2, 0, 0], spine: [-0.6, 0, 0], head: [-0.4, 0, 0],
      leftShoulder: [-0.7, 0, 1.7], leftElbow: [-0.5, 0, 0], rightShoulder: [-0.7, 0, -1.7], rightElbow: [-0.5, 0, 0],
      leftHip: [0.75, 0, 0.2], leftKnee: [1.7, 0, 0], leftAnkle: [0.7, 0, 0], rightHip: [0.75, 0, -0.2], rightKnee: [1.7, 0, 0], rightAnkle: [0.7, 0, 0],
    },
    {
      at: 0.45, air: top, turn: [0.3, 0, 0], spine: [0.7, 0, 0], head: [0.35, 0, 0],
      leftShoulder: [1.3, 0, 0.9], leftElbow: [-0.15, 0, 0], rightShoulder: [1.3, 0, -0.9], rightElbow: [-0.15, 0, 0],
      leftHip: [-0.65, 0, 0.2], leftKnee: [0.35, 0, 0], leftAnkle: [0.6, 0, 0], rightHip: [-0.2, 0, -0.2], rightKnee: [0.6, 0, 0], rightAnkle: [0.6, 0, 0],
    },
    {
      at: 0.6, air: top * 0.6, turn: [0.15, 0, 0], spine: [0.5, 0, 0], head: [0, 0, 0],
      leftShoulder: [0.9, 0, 1.2], leftElbow: [-0.2, 0, 0], rightShoulder: [0.9, 0, -1.2], rightElbow: [-0.2, 0, 0],
      leftHip: [-0.5, 0, 0.2], leftKnee: [0.4, 0, 0], leftAnkle: [0.3, 0, 0], rightHip: [-0.3, 0, -0.2], rightKnee: [0.5, 0, 0], rightAnkle: [0.3, 0, 0],
    },
    { at: 0.82, ...LAND },
    { at: 1 },
  ]);
};

/** The flying header: flat out in the air, arms swept back. */
const headerDive = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.header');
  const FLAT = {
    turn: [1.3, 0, 0], spine: [-0.15, 0, 0], head: [-0.55, 0, 0],
    leftShoulder: [0.5, 0, 0.75], leftElbow: [-0.1, 0, 0], rightShoulder: [0.5, 0, -0.75], rightElbow: [-0.1, 0, 0],
    leftHip: [0.2, 0, 0.12], leftKnee: [0.15, 0, 0], leftAnkle: [0.9, 0, 0], rightHip: [0.35, 0, -0.12], rightKnee: [0.7, 0, 0], rightAnkle: [0.9, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.1, ...BEND, spine: [0.6, 0, 0], leftShoulder: [0.8, 0, 0.7], leftElbow: [-0.3, 0, 0], rightShoulder: [0.8, 0, -0.7], rightElbow: [-0.3, 0, 0] },
    { at: 0.32, air: top * 0.9, ...FLAT, turn: [1.0, 0, 0], head: [-0.8, 0, 0], leftShoulder: [-0.4, 0, 1.4], rightShoulder: [-0.4, 0, -1.4] },
    { at: 0.45, air: top, ...FLAT },
    { at: 0.62, air: top * 0.6, ...FLAT, turn: [0.95, 0, 0], leftHip: [-0.6, 0, 0.2], leftKnee: [1.0, 0, 0], rightHip: [-0.6, 0, -0.2], rightKnee: [1.2, 0, 0] },
    { at: 0.82, ...LAND },
    { at: 1 },
  ]);
};

/** Mega Dunk. Flies like a hero, the ball in one fist ahead of her and the legs trailing, and smashes it down. */
const megaDunk = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.dunk');
  const FLIGHT = {
    turn: [0.75, -0.15, -0.12], spine: [-0.2, -0.1, -0.1], head: [-0.45, 0.25, -0.1],
    leftShoulder: [0.85, 0, 0.95], leftElbow: [-0.15, 0, 0], rightShoulder: [-2.7, 0, -0.45], rightElbow: [-0.05, 0, 0],
    leftHip: [0.25, 0, 0.1], leftKnee: [0.3, 0, 0], leftAnkle: [0.9, 0, 0], rightHip: [0.15, 0, -0.1], rightKnee: [1.2, 0, 0], rightAnkle: [0.9, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.08, ...BEND, spine: [0.6, 0, 0], leftShoulder: [0.6, 0, 0.6], leftElbow: [-0.3, 0, 0], rightShoulder: [-1.1, 0, -0.2], rightElbow: [-0.7, 0, 0] },
    { at: 0.22, air: top * 0.6, ...FLIGHT, turn: [0.55, -0.1, -0.1] },
    { at: 0.46, air: top, ...FLIGHT },
    { at: 0.56, air: top, ...FLIGHT, turn: [0.45, -0.1, -0.1], rightShoulder: [-2.35, 0, -0.35] },
    {
      at: 0.63, air: top * 0.9, turn: [0.35, 0.2, 0], spine: [0.55, 0.2, 0], head: [-0.2, -0.2, 0],
      leftShoulder: [0.9, 0, 1.3], leftElbow: [-0.2, 0, 0], rightShoulder: [-0.7, 0, -0.1], rightElbow: [-0.05, 0, 0],
      leftHip: [-1.0, 0, 0.35], leftKnee: [1.2, 0, 0], leftAnkle: [0.4, 0, 0], rightHip: [-0.7, 0, -0.35], rightKnee: [1.4, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    { at: 0.82, ...LAND },
    { at: 1 },
  ]);
};

/** Slam Dunk with one hand: the ball cocked back behind the head, one knee up, and down it comes. */
const slamOne = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.dunk');
  return keyed(t, [
    { at: 0 },
    { at: 0.08, ...BEND, spine: [0.6, 0, 0], leftShoulder: [0.6, 0, 0.6], leftElbow: [-0.3, 0, 0], rightShoulder: [-1.1, 0, -0.2], rightElbow: [-0.9, 0, 0] },
    {
      at: 0.32, air: top * 0.8, turn: [-0.15, -0.4, -0.2], spine: [-0.3, -0.2, -0.25], head: [0.05, 0.45, -0.25],
      leftShoulder: [-1.4, 0, 0.9], leftElbow: [-0.4, 0, 0], rightShoulder: [-3.2, 0, -0.85], rightElbow: [-0.7, 0, 0],
      leftHip: [-1.75, 0, 0.2], leftKnee: [1.9, 0, 0], leftAnkle: [0.4, 0, 0], rightHip: [0.6, 0, -0.2], rightKnee: [0.9, 0, 0], rightAnkle: [0.8, 0, 0],
    },
    {
      at: 0.56, air: top, turn: [0.15, -0.1, -0.12], spine: [0.05, 0, -0.15], head: [-0.1, 0.1, -0.2],
      leftShoulder: [0.2, 0, 1.2], leftElbow: [-0.4, 0, 0], rightShoulder: [-2.5, 0, -0.5], rightElbow: [-0.1, 0, 0],
      leftHip: [-1.6, 0, 0.3], leftKnee: [1.8, 0, 0], leftAnkle: [0.4, 0, 0], rightHip: [0.3, 0, -0.3], rightKnee: [1.3, 0, 0], rightAnkle: [0.7, 0, 0],
    },
    {
      at: 0.64, air: top * 0.9, turn: [0.3, 0.25, 0], spine: [0.6, 0.25, 0], head: [-0.2, -0.3, 0],
      leftShoulder: [0.7, 0, 1.0], leftElbow: [-0.4, 0, 0], rightShoulder: [-0.7, 0, -0.1], rightElbow: [-0.05, 0, 0],
      leftHip: [-1.0, 0, 0.35], leftKnee: [1.4, 0, 0], leftAnkle: [0.4, 0, 0], rightHip: [-0.8, 0, -0.35], rightKnee: [1.5, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    { at: 0.82, ...LAND },
    { at: 1 },
  ]);
};

/** Slam Dunk with both hands: heels up behind, then folds like a pocket knife. */
const slamTwo = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.dunk');
  const UP = {
    leftShoulder: [-2.65, 0, 0.25], leftElbow: [-0.55, 0, 0], rightShoulder: [-2.65, 0, -0.25], rightElbow: [-0.55, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.08, ...BEND, spine: [0.5, 0, 0], leftShoulder: [-0.4, 0, 0.1], leftElbow: [-1.1, 0, 0], rightShoulder: [-0.4, 0, -0.1], rightElbow: [-1.1, 0, 0] },
    {
      at: 0.34, air: top * 0.8, ...UP, turn: [-0.15, 0, 0], spine: [-0.45, 0, 0], head: [0.1, 0, 0],
      leftHip: [0.55, 0, 0.4], leftKnee: [2.0, 0, 0], leftAnkle: [0.7, 0, 0], rightHip: [0.55, 0, -0.4], rightKnee: [2.0, 0, 0], rightAnkle: [0.7, 0, 0],
    },
    {
      at: 0.56, air: top, ...UP, leftShoulder: [-2.25, 0, 0.2], rightShoulder: [-2.25, 0, -0.2], turn: [0.1, 0, 0], spine: [0, 0, 0], head: [-0.05, 0, 0],
      leftHip: [-0.4, 0, 0.6], leftKnee: [1.0, 0, 0], leftAnkle: [0.6, 0, 0], rightHip: [-0.4, 0, -0.6], rightKnee: [1.0, 0, 0], rightAnkle: [0.6, 0, 0],
    },
    {
      at: 0.64, air: top * 0.9, turn: [0.15, 0, 0], spine: [0.75, 0, 0], head: [-0.2, 0, 0],
      leftShoulder: [-0.7, 0, 0.3], leftElbow: [-0.05, 0, 0], rightShoulder: [-0.7, 0, -0.3], rightElbow: [-0.05, 0, 0],
      leftHip: [-1.5, 0, 0.75], leftKnee: [0.15, 0, 0], leftAnkle: [0.5, 0, 0], rightHip: [-1.5, 0, -0.75], rightKnee: [0.15, 0, 0], rightAnkle: [0.5, 0, 0],
    },
    { at: 0.82, ...LAND },
    { at: 1 },
  ]);
};

/** Slam Dunk with a whole turn on the way up. */
const slamSpin = (t: number, lifted = false) => {
  const pose = slamOne(t, lifted);
  return turnedBy(pose, 0, curve([[0, 0], [0.06, 0], [0.48, FULL], [1, FULL]], t));
};

/** Jump Shot: straight up, heels behind, both hands over the head, and the wrists hang after it. */
const jumpShot = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.jump');
  return keyed(t, [
    { at: 0 },
    { at: 0.14, ...BEND, spine: [0.3, 0, 0], head: [-0.3, 0, 0], leftShoulder: [-0.5, 0, 0.07], leftElbow: [-1.3, 0, 0], rightShoulder: [-0.5, 0, -0.07], rightElbow: [-1.3, 0, 0] },
    {
      at: 0.5, air: top, spine: [-0.15, 0, 0], head: [-0.15, 0, 0],
      leftShoulder: [-2.3, 0, 0.2], leftElbow: [-0.45, 0, 0], rightShoulder: [-2.3, 0, -0.2], rightElbow: [-0.45, 0, 0],
      leftHip: [0.25, 0, 0.2], leftKnee: [1.5, 0, 0], leftAnkle: [0.7, 0, 0], rightHip: [0.1, 0, -0.2], rightKnee: [1.2, 0, 0], rightAnkle: [0.7, 0, 0],
    },
    {
      at: 0.6, air: top * 0.9, spine: [0, 0, 0], head: [-0.25, 0, 0],
      leftShoulder: [-2.2, 0, 0.55], leftElbow: [-0.1, 0, 0], rightShoulder: [-2.45, 0, -0.45], rightElbow: [0, 0, 0],
      leftHip: [0.1, 0, 0.12], leftKnee: [0.5, 0, 0], leftAnkle: [0.8, 0, 0], rightHip: [0, 0, -0.12], rightKnee: [0.3, 0, 0], rightAnkle: [0.8, 0, 0],
    },
    { at: 0.84, ...LAND, leftShoulder: [-1.1, 0, 0.7], rightShoulder: [-1.1, 0, -0.7] },
    { at: 1 },
  ]);
};

/** Jump Shot falling away from the hoop, one knee high. */
const fadeaway = (t: number, lifted = false) => {
  const top = lifted ? 0 : cfg('animation.leap.jump');
  return keyed(t, [
    { at: 0 },
    { at: 0.14, ...BEND, spine: [0.3, 0, 0], head: [-0.3, 0, 0], leftShoulder: [-0.5, 0, 0.07], leftElbow: [-1.3, 0, 0], rightShoulder: [-0.5, 0, -0.07], rightElbow: [-1.3, 0, 0] },
    {
      at: 0.5, air: top, turn: [-0.5, 0, 0], spine: [-0.1, 0, 0], head: [0.25, 0, 0],
      leftShoulder: [-2.0, 0, 0.2], leftElbow: [-0.45, 0, 0], rightShoulder: [-2.0, 0, -0.2], rightElbow: [-0.45, 0, 0],
      leftHip: [0.1, 0, 0.12], leftKnee: [0.15, 0, 0], leftAnkle: [0.8, 0, 0], rightHip: [-1.6, 0, -0.1], rightKnee: [1.7, 0, 0], rightAnkle: [0.4, 0, 0],
    },
    {
      at: 0.62, air: top * 0.9, turn: [-0.45, 0, 0], spine: [0, 0, 0], head: [0.2, 0, 0],
      leftShoulder: [-1.9, 0, 0.7], leftElbow: [-0.1, 0, 0], rightShoulder: [-2.15, 0, -0.45], rightElbow: [0, 0, 0],
      leftHip: [0.1, 0, 0.12], leftKnee: [0.2, 0, 0], leftAnkle: [0.7, 0, 0], rightHip: [-1.3, 0, -0.1], rightKnee: [1.3, 0, 0], rightAnkle: [0.4, 0, 0],
    },
    { at: 0.84, ...LAND },
    { at: 1 },
  ]);
};

/** Dodge: one whole turn, low, with the arms flung out. To the body's left; `mirrored` gives the other side. */
const dodge = (t: number) => {
  const LOW = {
    turn: [0.1, 0, -0.3], spine: [0.35, 0, -0.1], head: [-0.25, 0, 0.2],
    leftShoulder: [-0.2, 0, 1.5], leftElbow: [-0.3, 0, 0], rightShoulder: [0.2, 0, -1.4], rightElbow: [-0.4, 0, 0],
  } satisfies Partial<Key>;
  const pose = keyed(t, [
    { at: 0 },
    { at: 0.16, ...LOW, leftHip: [-0.9, 0, 0.5], leftKnee: [1.5, 0, 0], leftAnkle: [-0.5, 0, -0.3], rightHip: [-0.3, 0, -0.6], rightKnee: [0.6, 0, 0], rightAnkle: [0.2, 0, 0.3] },
    { at: 0.36, ...LOW, leftHip: [-0.4, 0, 0.2], leftKnee: [1.1, 0, 0], leftAnkle: [-0.5, 0, 0], rightHip: [-1.4, 0, -0.5], rightKnee: [1.5, 0, 0], rightAnkle: [0.2, 0, 0] },
    { at: 0.6, ...LOW, turn: [0.15, 0, -0.12], leftHip: [-1.1, 0, 0.4], leftKnee: [1.3, 0, 0], leftAnkle: [0, 0, 0], rightHip: [0.2, 0, -0.3], rightKnee: [0.8, 0, 0], rightAnkle: [0.4, 0, 0] },
    { at: 1 },
  ]);
  return turnedBy(pose, 0, curve([[0, 0], [0.72, FULL], [1, FULL]], t));
};

/** Dodge with a leap: legs apart in the air like a dancer, leaning into the way she goes. */
const dodgeLeap = (t: number) => {
  const top = cfg('animation.leap.dodge');
  const SPLIT = {
    turn: [0.1, 0.15, -0.42], spine: [0.05, 0, 0.2], head: [-0.1, 0, 0.2],
    leftShoulder: [-0.3, 0, 1.7], leftElbow: [-0.15, 0, 0], rightShoulder: [0.3, 0, -1.6], rightElbow: [-0.15, 0, 0],
    leftHip: [-1.35, 0, 0.5], leftKnee: [0.25, 0, 0], leftAnkle: [0.6, 0, 0], rightHip: [0.95, 0, -0.4], rightKnee: [0.5, 0, 0], rightAnkle: [0.8, 0, 0],
  } satisfies Partial<Key>;
  return keyed(t, [
    { at: 0 },
    { at: 0.24, air: top * 0.7, ...SPLIT },
    { at: 0.5, air: top, ...SPLIT, turn: [0.15, 0, -0.2] },
    { at: 0.8, ...BEND, spine: [0.45, 0, 0], head: [-0.3, 0, 0], leftShoulder: [0.4, 0, 0.9], rightShoulder: [0.2, 0, -0.9] },
    { at: 1 },
  ]);
};

/** Rainbow Flick: a heel sends the ball up behind her, and she leaps after it with her head back to watch it. */
const rainbow = (t: number) => {
  const top = cfg('animation.leap.rainbow');
  return keyed(t, [
    { at: 0 },
    { at: 0.18, ...BEND, spine: [0.5, 0, 0], leftShoulder: [0.5, 0, 0.9], rightShoulder: [0.5, 0, -0.9] },
    {
      at: 0.4, air: top * 0.35, turn: [0.45, 0, 0], spine: [0.25, 0, 0], head: [-0.7, 0, 0],
      leftShoulder: [0.3, 0, 1.6], leftElbow: [-0.1, 0, 0], rightShoulder: [0.3, 0, -1.6], rightElbow: [-0.1, 0, 0],
      leftHip: [-0.5, 0, 0.1], leftKnee: [0.4, 0, 0], leftAnkle: [0.7, 0, 0], rightHip: [0.9, 0, -0.1], rightKnee: [1.9, 0, 0], rightAnkle: [-0.2, 0, 0],
    },
    {
      at: 0.62, air: top, turn: [-0.05, 0, 0], spine: [-0.25, 0, 0], head: [-0.45, 0, 0],
      leftShoulder: [-0.7, 0, 2.0], leftElbow: [-0.2, 0, 0], rightShoulder: [-0.7, 0, -2.0], rightElbow: [-0.2, 0, 0],
      leftHip: [0.85, 0, 0.1], leftKnee: [0.6, 0, 0], leftAnkle: [0.8, 0, 0], rightHip: [-1.4, 0, -0.1], rightKnee: [0.35, 0, 0], rightAnkle: [0.3, 0, 0],
    },
    { at: 0.86, ...BEND, spine: [0.3, 0, 0], head: [-0.5, 0, 0], leftShoulder: [-0.6, 0, 0.9], rightShoulder: [-0.6, 0, -0.9] },
    { at: 1 },
  ]);
};

/** `touches` is the part of her that hits the ball or carries it, so that a match can draw the two together. */
export const moveClips = {
  rocket: { label: 'Rocket kick', loop: false, touches: 'foot', pose: rocket },
  bicycle: { label: 'Bicycle kick', loop: false, touches: 'foot', pose: bicycle },
  header: { label: 'Header', loop: false, touches: 'head', pose: header },
  headerDive: { label: 'Flying header', loop: false, touches: 'head', pose: headerDive },
  megaDunk: { label: 'Mega dunk', loop: false, touches: 'hand', pose: megaDunk },
  slamOne: { label: 'Slam dunk', loop: false, touches: 'hand', pose: slamOne },
  slamTwo: { label: 'Slam dunk, two hands', loop: false, touches: 'hands', pose: slamTwo },
  slamSpin: { label: 'Slam dunk with a spin', loop: false, touches: 'hand', pose: slamSpin },
  jumpShot: { label: 'Jump shot', loop: false, touches: 'hands', pose: jumpShot },
  fadeaway: { label: 'Jump shot, leaning back', loop: false, touches: 'hands', pose: fadeaway },
  dodge: { label: 'Dodge', loop: false, pose: dodge },
  dodgeLeap: { label: 'Dodge with a leap', loop: false, pose: dodgeLeap },
  rainbow: { label: 'Rainbow flick', loop: false, pose: rainbow },
} satisfies Record<string, Clip>;
