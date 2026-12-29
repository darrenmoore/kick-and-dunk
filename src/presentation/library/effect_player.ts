import type { Object3D } from 'three';
import { createRandom } from '../../core/random.ts';
import type { Quality } from '../arena/piece.ts';
import { disposeAll } from '../arena/dispose.ts';
import type { BuiltEffect, Effect, EffectLook } from './effect.ts';
import { effects } from './registry.ts';

interface Playing { built: BuiltEffect; effect: Effect; id: string; age: number }

/** Plays effects inside `parent`. Looks only: it has random numbers of its own, so it cannot change a result. */
export function createEffectPlayer(parent: Object3D, quality: Quality = 'high') {
  const random = createRandom(1);
  let playing: Playing[] = [];
  // Finished ones are kept and used again. Making one in the middle of play is slow enough to be felt.
  const spare = new Map<string, BuiltEffect[]>();

  function put(id: string, built: BuiltEffect) {
    built.object.visible = false;
    spare.set(id, [...(spare.get(id) ?? []), built]);
  }

  function take(id: string): { built: BuiltEffect; effect: Effect } {
    const effect = Object.hasOwn(effects, id) ? effects[id] : undefined;
    if (!effect) throw new Error(`Unknown effect "${id}"`);
    const waiting = spare.get(id)?.pop();
    if (waiting) return { built: waiting, effect };
    const built = effect.build({ random, quality });
    parent.add(built.object);
    return { built, effect };
  }

  return {
    /** Gives back what it draws, for something that has to go along with whoever holds it, and whether it is still going. */
    play(id: string, at: { x: number; y: number; z: number }, look: EffectLook): { object: Object3D; readonly playing: boolean } {
      const { built, effect } = take(id);
      built.object.position.set(at.x, at.y, at.z);
      built.object.visible = true;
      built.start(look);
      built.draw(0);
      const one = { built, effect, id, age: 0 };
      playing.push(one);
      return { object: built.object, get playing() { return playing.includes(one); } };
    },
    update(seconds: number): void {
      playing = playing.filter((one) => {
        one.age += seconds;
        if (one.age < one.effect.seconds()) {
          one.built.draw(one.age);
          return true;
        }
        put(one.id, one.built);
        return false;
      });
    },
    /** Cuts everything short. */
    stop(): void {
      for (const { id, built } of playing) put(id, built);
      playing = [];
    },
    get busy() { return playing.length > 0; },
    dispose(): void {
      for (const { built } of playing) disposeAll(built.object);
      for (const built of [...spare.values()].flat()) disposeAll(built.object);
      playing = [];
      spare.clear();
    },
  };
}
export type EffectPlayer = ReturnType<typeof createEffectPlayer>;
