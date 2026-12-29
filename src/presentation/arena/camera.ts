import { MathUtils, type PerspectiveCamera } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';

/** The screen shape an arena's camera numbers are chosen for. */
export const DESIGNED_FOR = 16 / 9;

/**
 * Puts a camera where the arena wants it. The game and the tools all use this, so they agree on what
 * is in view. Call it again whenever the canvas changes shape: a squarer screen sees just as much of
 * the pitch from side to side, and more above and below it.
 */
export function aimArenaCamera(camera: PerspectiveCamera, { camera: { height, distance, fieldOfView } }: Arena): void {
  const slope = Math.tan(MathUtils.degToRad(fieldOfView) / 2) * Math.max(1, DESIGNED_FOR / camera.aspect);
  camera.fov = MathUtils.radToDeg(Math.atan(slope)) * 2;
  camera.near = 0.5;
  camera.far = 1000;
  camera.position.set(0, height, distance);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
}

/** Metres to spare beside each goal. */
const BESIDE_GOAL = 0.3;
/** How far down the lower half of the picture the near line may come. The rest is for the crowd and the controls. */
const NEAR_LINE = 0.58;

/** What has to be in the picture: how far each is from its middle, and how much nearer than the middle of the pitch. */
function mustShow({ camera, pitch, goal }: Arena) {
  const down = Math.atan2(camera.height, camera.distance);
  const cut = pitch.corner * (1 - Math.SQRT1_2);
  const beside = (x: number, z: number) => ({ off: (x + BESIDE_GOAL) / DESIGNED_FOR, nearer: z * Math.cos(down) });
  return [
    beside(pitch.length / 2 + goal.depth, goal.width / 2),
    beside(pitch.length / 2 - cut, pitch.width / 2 - cut),
    { off: (pitch.width / 2) * (Math.sin(down) / NEAR_LINE), nearer: (pitch.width / 2) * Math.cos(down) },
  ];
}

/** How far from the middle a camera has to be to see the whole pitch. `slope` is the tangent of half its view, up and down. */
export const awayForWholePitch = (arena: Arena, slope: number): number =>
  Math.max(...mustShow(arena).map(({ off, nearer }) => off / slope + nearer));

/**
 * The arena's camera, moved straight in or out until the pitch and both goals just fit. If the limits stop
 * it too near for a big pitch, it takes a wider view instead.
 */
export function cameraForWholePitch(arena: Arena): Arena['camera'] {
  const { camera } = arena;
  const { cameraHeight, cameraDistance, fieldOfView } = cfg('arenas.limits');
  const down = Math.atan2(camera.height, camera.distance);
  const wanted = awayForWholePitch(arena, Math.tan(MathUtils.degToRad(camera.fieldOfView) / 2));
  const away = Math.min(wanted, cameraHeight.max / Math.sin(down), cameraDistance.max / Math.cos(down));
  const widest = Math.max(...mustShow(arena).map(({ off, nearer }) => off / (away - nearer)));
  const view = MathUtils.radToDeg(Math.atan(widest)) * 2;
  const round = (value: number, { min, max }: { min: number; max: number }) =>
    MathUtils.clamp(Math.round(value * 10) / 10, min, max);
  return {
    height: round(away * Math.sin(down), cameraHeight),
    distance: round(away * Math.cos(down), cameraDistance),
    fieldOfView: away < wanted
      ? Math.min(Math.ceil(view / fieldOfView.step) * fieldOfView.step, fieldOfView.max)
      : camera.fieldOfView,
  };
}
