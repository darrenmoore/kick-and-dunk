import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { pitchSizeIds } from '../../src/content/lookup.ts';
import { repaired } from '../../src/game/arcade/choice.ts';
import { planArcade } from '../../src/game/arcade/plan.ts';
import { replay } from '../../src/game/saved/replay.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import { arenaOfSize } from '../../src/presentation/arena/size.ts';
import { playMatch, setUp } from './bots.ts';
import { playAndKeep } from './saved.ts';

vi.setConfig({ testTimeout: 60_000 });

const others = pitchSizeIds().filter((id) => id !== cfg('arenas.usualSize'));
const arenas = savedArenas();

describe('a pitch of another size', () => {
  it.each(arenas.flatMap((arena) => others.map((size) => [arena.id, size, arena] as const)))('%s, %s: the whole pitch and both goals are in view', (_id, size, usual) => {
    const arena = arenaOfSize(usual, size);
    expect(arena.pitch.length).not.toBe(usual.pitch.length);
    expect([arena.goal, arena.hoop]).toEqual([usual.goal, usual.hoop]);
    const camera = new PerspectiveCamera(arena.camera.fieldOfView, 16 / 9);
    aimArenaCamera(camera, arena);
    camera.updateMatrixWorld();
    const { pitch: { length, width, corner }, goal } = arena;
    const cut = corner * (1 - Math.SQRT1_2);
    for (const [x, z] of [[length / 2 - cut, width / 2 - cut], [length / 2 + goal.depth, goal.width / 2]] as const) {
      const seen = new Vector3(x, 0, z).project(camera);
      expect(seen.x).toBeLessThan(1);
      expect(seen.y).toBeGreaterThan(-1);
    }
  });

  it('is the arena itself when it is the usual one, and when nobody says', () => {
    for (const arena of arenas) {
      expect(arenaOfSize(arena)).toBe(arena);
      expect(arenaOfSize(arena, cfg('arenas.usualSize'))).toBe(arena);
    }
  });

  it.each(others.flatMap((size) => [2, 5].map((side) => [size, side] as const)))('%s, %d a side: a match finishes, and nothing gets stuck', (size, side) => {
    const [arena] = arenas;
    if (!arena) throw new Error('There is no arena');
    expect(playMatch(setUp(arenaOfSize(arena, size), 41, side, { secondsPerHalf: 60 }), 'medium', 'clumsy').problems).toEqual([]);
  });

  it('is kept in the recipe, so the game plays again the same', () => {
    const { recipe } = planArcade({ ...repaired(undefined), size: 'big' }, new URLSearchParams('seed=5&assist=0.5&minutes=0.5')).start();
    expect(recipe.setup.arena.pitch.length).toBeGreaterThan(20);
    const { game } = playAndKeep(recipe, { longest: 60 * 60 * 10 });
    expect(replay(game)).toEqual({ result: 'same' });
  });

  it('is the usual one for whoever chose before there were sizes', () => {
    expect(repaired({ kind: 'hoop-party' })).toMatchObject({ kind: 'hoop-party', size: cfg('arenas.usualSize') });
  });
});
