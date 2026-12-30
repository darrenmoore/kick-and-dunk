import { type BufferAttribute, type InterleavedBufferAttribute, InstancedMesh, Line, Mesh, type Object3D, Points, Sprite } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { type Arena, AT_THE_MIDDLE, type Item, type Place } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { pitchSizeIds } from '../../src/content/lookup.ts';
import { disposeAll } from '../../src/presentation/arena/dispose.ts';
import { createArenaModel } from '../../src/presentation/arena/model.ts';
import type { BuiltPiece, Quality, Setting, Settings } from '../../src/presentation/arena/piece.ts';
import { floors, pieces, settingsFor } from '../../src/presentation/arena/registry.ts';
import { arenaOfSize } from '../../src/presentation/arena/size.ts';
import { withoutScreen } from './no_screen.ts';

withoutScreen();

const QUALITIES: readonly Quality[] = ['low', 'high'];
const usual = savedArenas().find(({ id }) => id === cfg('arenas.default'))!;
const made: Object3D[] = [];
afterEach(() => made.splice(0).forEach(disposeAll));

/** The ends of a setting that the arena tool lets her drag to. A colour has none. */
function endsOf(setting: Setting): (number | boolean | string)[] {
  switch (setting.kind) {
    case 'number': return [setting.min, setting.max];
    case 'switch': return [false, true];
    case 'choice': return Object.keys(setting.options);
    case 'color': return [];
  }
}

const isFinite = (at: BufferAttribute | InterleavedBufferAttribute) => {
  for (let i = 0; i < at.count; i++) {
    for (let part = 0; part < at.itemSize; part++) if (!Number.isFinite(at.getComponent(i, part))) return false;
  }
  return true;
};

/** What would show as a hole or a flash: a number that is none, in a shape or in where it stands. */
function wrongIn(object: Object3D): string[] {
  const wrong: string[] = [];
  object.updateMatrixWorld(true);
  object.traverse((part) => {
    if (!part.matrixWorld.elements.every(Number.isFinite)) wrong.push(`${part.type} stands nowhere`);
    if (!(part instanceof Mesh || part instanceof Points || part instanceof Line)) return;
    const { geometry } = part;
    if (!geometry.getAttribute('position')) wrong.push('a shape without corners');
    for (const [name, at] of Object.entries(geometry.attributes)) if (!isFinite(at as BufferAttribute)) wrong.push(`${name} is not a number`);
    if (part instanceof InstancedMesh && !isFinite(part.instanceMatrix)) wrong.push('a copy stands nowhere');
  });
  return wrong;
}

const drawsOf = (object: Object3D): number => {
  let many = 0;
  object.traverse((part) => void (many += Number(part instanceof Mesh || part instanceof Points || part instanceof Line || part instanceof Sprite)));
  return many;
};

/** Everything that can happen to it in a match, so that whatever only breaks when it moves breaks here. */
function live({ update, onExcited, onScore, onClang }: BuiltPiece): void {
  update?.(1 / 60);
  onExcited?.(1);
  onScore?.('left');
  onClang?.('right');
  for (let i = 0; i < 20; i++) update?.(0.25);
  onScore?.('right');
  update?.(1 / 60);
}

function check(kind: 'scenery' | 'elements', id: string, { quality, given = {}, arena = usual, places }: {
  quality: Quality; given?: Item['settings']; arena?: Arena; places?: readonly Place[];
}): BuiltPiece {
  const piece = pieces[kind][id]!;
  const built = piece.build({ arena, quality, settings: settingsFor(piece.settings, given), places: places ?? [{ ...AT_THE_MIDDLE, ...piece.startsAt }] });
  made.push(built.object);
  live(built);
  expect(wrongIn(built.object), `${id} on ${quality} with ${JSON.stringify(given)}`).toEqual([]);
  return built;
}

const all = (['scenery', 'elements'] as const).flatMap((kind) => Object.keys(pieces[kind]).map((id) => [id, kind] as const));
const settingsOf = (kind: 'scenery' | 'elements', id: string): Settings => pieces[kind][id]!.settings;

describe.each(all)('%s', (id, kind) => {
  it('can be built as it comes, and there is something to see', () => {
    for (const quality of QUALITIES) check(kind, id, { quality });
    expect(drawsOf(check(kind, id, { quality: 'high' }).object)).toBeGreaterThan(0);
  });

  it('can be built with every setting at its ends', () => {
    for (const [name, setting] of Object.entries(settingsOf(kind, id))) {
      for (const end of endsOf(setting)) for (const quality of QUALITIES) check(kind, id, { quality, given: { [name]: end } });
    }
    // Some have so many settings that a busy computer needs longer than usual.
  }, 30_000);
});

it.each(Object.keys(floors))('the floor %s can be built', (id) => {
  const floor = floors[id]!;
  for (const quality of QUALITIES) {
    const object = floor.build({ ...usual, floor: { ...usual.floor, style: id, colors: floor.colors.map((each) => each.default) } }, quality);
    made.push(object);
    expect(wrongIn(object)).toEqual([]);
    expect(drawsOf(object)).toBeGreaterThan(0);
  }
});

it.each(savedArenas().map((arena) => [arena.id, arena] as const))('%s can be built whole, on every size of pitch', (_id, arena) => {
  for (const size of pitchSizeIds()) {
    for (const quality of QUALITIES) {
      const model = createArenaModel(arenaOfSize(arena, size), quality);
      made.push(model.object);
      model.update(1 / 60);
      model.onScore('left');
      model.update(1 / 60);
      expect(wrongIn(model.object), `${size} ${quality}`).toEqual([]);
    }
  }
});
