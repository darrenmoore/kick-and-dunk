import { Group, type Object3D } from 'three';
import type { Arena } from '../../content/arena.ts';
import { disposeAll } from './dispose.ts';
import { buildGoals } from './goals.ts';
import { edgeLight } from './markings.ts';
import type { BuiltPiece, Quality } from './piece.ts';
import { floors, pieces, settingsFor } from './registry.ts';

export interface ArenaModel {
  object: Group;
  /**
   * Changes to another arena, or a changed one, building only the parts that will look different. While
   * a slider is being dragged, say so with `settled` false: scenery that only has to move stays put,
   * because pictures as big as the skyline's take too long to make on every step.
   */
  show(arena: Arena, quality: Quality, settled?: boolean): void;
  /**
   * Makes what will look different one part at a time, with `warm` after each, while the old arena goes on being seen. Then `show()` changes
   * them all at once. Nothing comes back if `isWanted` says no meanwhile. Nothing else may change this arena until it has been shown or dropped.
   */
  makeReady(arena: Arena, quality: Quality, how: { warm(object: Object3D): Promise<void>; isWanted(): boolean }): Promise<{ show(): void; drop(): void } | undefined>;
  update(seconds: number): void;
  onScore(side: 'left' | 'right'): void;
  onClang(side: 'left' | 'right'): void;
  /** From 0 to 1, for the crowd and the glowing edge. */
  setExcitement(how: number): void;
  dispose(): void;
}

/** Something to build, and what it is built from besides the arena itself. */
interface Plan { from: string; canWait: boolean; build(arena: Arena): BuiltPiece }

interface Part { from: string; built: BuiltPiece; arena: Arena; reads: Set<keyof Arena> }

const text = (value: unknown) => JSON.stringify(value);
const nextPicture = () => new Promise((done) => requestAnimationFrame(done));

/** Notices which fields of the arena are looked at, so a part is left alone when none of those change. */
function make({ from, build }: Plan, arena: Arena): Part {
  const reads = new Set<keyof Arena>();
  const watched = new Proxy(arena, {
    get(target, key) {
      if (Object.hasOwn(target, key)) reads.add(key as keyof Arena);
      return Reflect.get(target, key);
    },
  });
  return { from, built: build(watched), arena, reads };
}

const stillRight = (part: Part, { from, canWait }: Plan, arena: Arena, settled: boolean) =>
  part.from === from && ((canWait && !settled) || [...part.reads].every((key) => text(part.arena[key]) === text(arena[key])));

/** A floor with the light round its edge. */
function lit(object: Object3D): BuiltPiece {
  const light = edgeLight(object);
  return { object, onExcited: light?.excite, update: light?.update };
}

function plansFor(arena: Arena, quality: Quality): Plan[] {
  const floor = floors[arena.floor.style] ?? floors['grass-stripes'];
  const plans: Plan[] = [{ from: 'goals', canWait: false, build: buildGoals }];
  if (floor) {
    plans.push({ from: `floor ${quality}`, canWait: false, build: (now) => lit(floor.build(now, quality)) });
  }

  for (const kind of ['elements', 'scenery'] as const) {
    for (const item of arena[kind]) {
      if (item.hidden) continue;
      const piece = pieces[kind][item.piece];
      if (!piece) {
        console.warn(`No ${kind} piece called "${item.piece}", so ${arena.name} is drawn without it.`);
        continue;
      }
      plans.push({
        from: `${kind} ${quality} ${text(item)}`,
        canWait: kind === 'scenery',
        build(now) {
          const settings = settingsFor(piece.settings, item.settings);
          const built = piece.build({ arena: now, places: item.places, settings, quality });
          built.object.name = item.piece;
          return built;
        },
      });
    }
  }
  return plans;
}

/** The whole arena as the player sees it: floor, goals and hoops, then every piece the file lists. Without one, nothing yet. */
export function createArenaModel(arena: Arena | undefined, quality: Quality = 'high'): ArenaModel {
  const object = new Group();
  let parts: Part[] = [];
  let replaced: Part[] = [];

  function freeReplaced() {
    for (const { built } of replaced) disposeAll(built.object);
    replaced = [];
  }

  const model: ArenaModel = {
    object,
    show(next, nextQuality, settled = true) {
      freeReplaced();
      const left = [...parts];
      parts = plansFor(next, nextQuality).map((plan) => {
        const kept = left.findIndex((part) => stillRight(part, plan, next, settled));
        return (kept >= 0 && left.splice(kept, 1)[0]) || make(plan, next);
      });
      object.clear();
      for (const { built } of parts) object.add(built.object);
      // Freed at the next update, after the new ones have been drawn once: a shader that is always in
      // use is shared, and making it again would take longer than everything else here together.
      replaced = left;
    },
    async makeReady(next, nextQuality, { warm, isWanted }) {
      const left = [...parts];
      const coming: Part[] = [];
      const made: Part[] = [];
      const warmed: Promise<void>[] = [];
      const drop = () => {
        for (const { built } of made) disposeAll(built.object);
      };
      for (const plan of plansFor(next, nextQuality)) {
        const kept = left.findIndex((part) => stillRight(part, plan, next, true));
        const old = kept >= 0 ? left.splice(kept, 1)[0] : undefined;
        if (old) {
          coming.push(old);
          continue;
        }
        await nextPicture();
        if (!isWanted()) {
          drop();
          return undefined;
        }
        const part = make(plan, next);
        made.push(part);
        coming.push(part);
        warmed.push(warm(part.built.object));
      }
      await Promise.all(warmed);
      if (!isWanted()) {
        drop();
        return undefined;
      }
      return {
        show() {
          freeReplaced();
          parts = coming;
          object.clear();
          for (const { built } of parts) object.add(built.object);
          replaced = left;
        },
        drop,
      };
    },
    update(seconds) {
      freeReplaced();
      for (const { built } of parts) built.update?.(seconds);
    },
    onScore(side) {
      for (const { built } of parts) built.onScore?.(side);
    },
    onClang(side) {
      for (const { built } of parts) built.onClang?.(side);
    },
    setExcitement(how) {
      for (const { built } of parts) built.onExcited?.(how);
    },
    dispose() {
      freeReplaced();
      disposeAll(object);
    },
  };
  if (arena) model.show(arena, quality);
  return model;
}
