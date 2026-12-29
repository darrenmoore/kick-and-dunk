import { MathUtils, type Object3D } from 'three';
import { cfg } from '../../content/config.ts';
import type { MatchEvent } from '../../simulation/types.ts';
import { lookOf } from './move_looks.ts';

/** How big the shake is for a hoop, where a goal is 1. */
const HOOP = { long: 1, plain: 0.6 };

/**
 * A small knock of the camera for a hard kick, and a good shake for a score. The view only ever slides: it
 * never turns or zooms, which makes people feel sick. The settings say how much, and none at all with less movement.
 */
export function createNudge(settings: () => { shake: number; calm: boolean }) {
  let knock = 0;
  let shake = 0;
  let size = 0;

  return {
    onEvent(event: MatchEvent) {
      if (event.type === 'goal' || event.type === 'hoop') {
        shake = 1;
        size = event.type === 'goal' ? 1 : event.long ? HOOP.long : HOOP.plain;
      } else if (event.type === 'move' && event.stage === 'act') {
        const { shake: hard = 0 } = lookOf(event.move);
        // Not the last of a bigger one.
        if (hard > size * shake) [shake, size] = [1, hard];
      } else if (event.type === 'kick' && !event.move && event.strength >= cfg('game.cues.nudge.kickStrength')) {
        knock = 1;
      }
    },
    /**
     * Call it after the camera has been put in its place. `near` is how many metres fit where one does in the whole pitch, or
     * the same knock would be a bigger one from close by.
     */
    apply(camera: Object3D, seconds: number, near = 1) {
      const { shake: much, calm } = settings();
      if (calm) return;
      if (knock > 0) {
        const { metres, seconds: length } = cfg('game.cues.nudge');
        knock = Math.max(0, knock - seconds / length);
        camera.position.y -= Math.sin((1 - knock) * Math.PI) * knock * 0.4 * metres * much * near;
      }
      if (shake > 0) {
        const { metres, seconds: length, wobbles } = cfg('effects.shake');
        shake = Math.max(0, shake - seconds / length);
        const turn = (1 - shake) * wobbles * Math.PI * 2;
        const reach = MathUtils.lerp(0, metres * size * much * near, shake * shake);
        camera.position.x += Math.sin(turn * 0.8) * reach;
        camera.position.y -= Math.sin(turn) * reach;
      }
    },
  };
}
