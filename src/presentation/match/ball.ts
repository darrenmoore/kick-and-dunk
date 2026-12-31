import {
  Color, Float32BufferAttribute, GreaterDepth, Group, MathUtils, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three';
import { cfg } from '../../content/config.ts';
import type { BallState } from '../../simulation/types.ts';
import { isCalm } from '../library/lettering.ts';
import { disposeAll } from '../arena/dispose.ts';
import { takeMaterials } from '../characters/materials.ts';
import { footballPicture } from './football.ts';
import { wasPut } from './glide.ts';
import { groundMark, landingSpot, OVER_OTHERS } from './marks.ts';

/** Somebody's hands. */
export interface Grip {
  at: Vector3;
  /** How far the ball has got into them, from 0 to 1. */
  amount: number;
  /** From 0 to 1, how much their own body hides the ball: with their back to the camera, or in a dive. */
  turnedAway: number;
  /** Somebody else is in front of it. */
  covered: boolean;
}

/** Seconds for the spot under it to turn gold. */
const TO_GOLD = 0.08;

/** One football, and the spot on the ground under it. */
export function createBallView() {
  const picture = footballPicture();
  const materials = takeMaterials(picture);
  const geometry = new SphereGeometry(1, 28, 18);
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('color', new Float32BufferAttribute(new Array<number>(count * 3).fill(1), 3));

  const ball = new Mesh(geometry, materials.toon);
  ball.castShadow = true;
  // Shows only where something is in front of the ball, so a player's back or a post never hides it.
  const through = new Mesh(geometry, new MeshBasicMaterial({
    map: picture, transparent: true, depthFunc: GreaterDepth, depthWrite: false,
  }));
  through.renderOrder = 20;
  const spot = groundMark(landingSpot());
  const object = new Group().add(ball, new Mesh(geometry, materials.outline), through, spot);
  const [, outline] = object.children;
  for (const part of [ball, outline]) if (part) part.renderOrder = OVER_OTHERS + 1;

  const drawnAt = new Vector3();
  const turn = new Quaternion();
  const axis = new Vector3();
  const [white, gold] = [new Color('#ffffff'), new Color(cfg('effects.superGold'))];
  /** From 0 to 1: how golden the spot is. */
  let golden = 0;
  /** From 0 to 1: how much of the ring shows, next to the place where somebody is going to meet it. */
  let shown = 1;
  /** Seconds since it was shot wildly, or none. */
  let wild: number | undefined;

  return {
    object,
    /** Where the middle of it was last drawn. */
    at: drawnAt,
    /** Goes like a jelly from now on, or stops that. */
    wobble(on: boolean) { wild = on ? 0 : undefined; },
    /** `up` is how many metres above its place it is drawn. With `press` there is a move to be done with it in the air right now: X!
     * With `met` the ground already shows where somebody meets it, and one mark is enough. */
    draw(before: BallState, now: BallState, share: number, seconds: number, { grip, up = 0, press = false, met = false }: { grip?: Grip | undefined; up?: number; press?: boolean; met?: boolean } = {}) {
      const radius = cfg('game.ball.radius');
      const loose = 1 - (grip?.amount ?? 0);
      drawnAt.set(before.position.x, before.position.y, before.position.z)
        .lerp(axis.set(now.position.x, now.position.y, now.position.z), wasPut(before.position, now.position) ? 1 : share);
      if (grip) drawnAt.lerp(grip.at, grip.amount);
      drawnAt.y += up;

      const speed = axis.set(now.spin.x, now.spin.y, now.spin.z).length();
      if (speed > 0) ball.quaternion.premultiply(turn.setFromAxisAngle(axis.divideScalar(speed), speed * seconds));
      through.quaternion.copy(ball.quaternion);
      for (const part of [ball, outline, through]) {
        part?.position.copy(drawnAt);
        part?.scale.setScalar(radius);
      }
      if (wild !== undefined && !isCalm()) {
        const { size, times } = cfg('effects.wild.jelly');
        const more = size * Math.sin((wild += seconds) * times * Math.PI * 2);
        for (const part of [ball, outline, through]) part?.scale.set(radius * (1 + more), radius * (1 - more), radius * (1 + more));
      }

      // Not through the hands that hold it, unless a back or somebody else is in the way too.
      through.material.opacity = cfg('game.cues.ballThroughOthers') * Math.max(loose, grip?.covered ? 1 : grip?.turnedAway ?? 0);

      // The higher the ball, the wider and fainter the ring, so that it closes in as the ball comes down.
      const { from, solid, size, widerPerMetre, faintest, faintestAt } = cfg('game.cues.landingSpot');
      const height = drawnAt.y - radius;
      spot.visible = height > from;
      spot.position.x = drawnAt.x;
      spot.position.z = drawnAt.z;
      spot.scale.setScalar(radius * size + height * widerPerMetre);
      golden = MathUtils.clamp(golden + (press ? seconds : -seconds) / TO_GOLD, 0, 1);
      spot.material.color.lerpColors(white, gold, golden);
      shown = MathUtils.clamp(shown + (met ? -seconds : seconds) / cfg('game.cues.meeting.fadeSeconds'), 0, 1);
      spot.scale.multiplyScalar(1 + 0.35 * golden);
      spot.material.opacity = Math.max(loose * golden, loose * shown * MathUtils.smoothstep(height, from, solid) * MathUtils.mapLinear(Math.min(height, faintestAt), 0, faintestAt, 1, faintest));
    },
    dispose() {
      materials.release();
      disposeAll(new Group().add(through, spot));
      object.removeFromParent();
    },
  };
}
export type BallView = ReturnType<typeof createBallView>;
