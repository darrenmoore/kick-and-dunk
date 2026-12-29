import { cfg } from '../../content/config.ts';
import type { ClipId } from './clips.ts';
import { clips } from './clips.ts';
import { aboveFloor } from './floor.ts';
import { mirrored } from './keyframes.ts';
import { JOINTS, type Pose, type Vec3 } from './pose.ts';

export interface Animator {
  /** Starts a clip, blending from whatever is showing. Playing the same looping clip again does nothing. */
  play(id: ClipId): void;
  /** Left and right have changed places in what is showing, for somebody who goes on in a mirror. */
  flip(): void;
  /** Goes to this share of the clip, from 0 to 1. */
  seek(share: number): void;
  /** Moves time on and poses the body. `speed` is for the clip alone: joining two clips takes as long as ever. */
  update(seconds: number, speed?: number): void;
  readonly current: ClipId;
  /** How far through the clip it is, from 0 to 1. */
  readonly share: number;
  /** True once a clip that does not loop has reached its end. */
  readonly finished: boolean;
}

const ZERO: Vec3 = [0, 0, 0];
const FULL = Math.PI * 2;
/** A turn that is as near as can be to another one, or somebody half way through a spin would unwind it. */
const nearest = (to: number, from: number) => to - FULL * Math.round((to - from) / FULL);

function mix(from: Pose, to: Pose, amount: number): Pose {
  const between = (a: Vec3 = ZERO, b: Vec3 = ZERO): Vec3 => [
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ];
  return aboveFloor({
    move: between(from.move, to.move),
    turn: between(from.turn, [nearest(to.turn[0], from.turn[0]), nearest(to.turn[1], from.turn[1]), nearest(to.turn[2], from.turn[2])]),
    joints: Object.fromEntries(JOINTS.map((name) => [name, between(from.joints[name], to.joints[name])])),
  });
}

/** `lifted` is for the game, where the simulation raises whoever jumps, so the clips must not do it again. */
export function createAnimator(setPose: (pose: Pose) => void, lifted = false): Animator {
  let current: ClipId = 'idle';
  // A share of the clip rather than seconds, so changing a clip's length while it plays does not make it jump.
  let progress = 0;
  let showing = clips.idle.pose(0);
  let from = showing;
  let blended = Infinity;

  return {
    play(id) {
      if (id === current && clips[id].loop) return;
      current = id;
      progress = 0;
      from = showing;
      blended = 0;
    },
    flip() {
      showing = mirrored(showing);
      from = mirrored(from);
    },
    seek(share) {
      progress = share;
    },
    update(seconds, speed = 1) {
      const step = Math.max(0, seconds);
      const length = cfg(`animation.seconds.${current}`);
      const blendLength = cfg('animation.blendSeconds');
      progress += length > 0 ? (step * speed) / length : 1;
      progress = clips[current].loop ? progress % 1 : Math.min(1, progress);
      blended += step;

      const target = clips[current].pose(progress, lifted);
      const amount = blended < blendLength ? blended / blendLength : 1;
      showing = amount < 1 ? mix(from, target, amount * amount * (3 - 2 * amount)) : target;
      setPose(showing);
    },
    get current() { return current; },
    get share() { return progress; },
    get finished() { return !clips[current].loop && progress >= 1; },
  };
}
