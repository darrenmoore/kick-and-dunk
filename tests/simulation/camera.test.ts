import { type PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Arena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { cameraView, cameraViewIds } from '../../src/content/lookup.ts';
import { createRandom } from '../../src/core/random.ts';
import { cameraForWholePitch } from '../../src/presentation/arena/camera.ts';
import { edges } from '../../src/presentation/camera/rig.ts';
import { backdrop } from '../../src/presentation/scenery/shared/backdrop.ts';
import { setUp } from './bots.ts';
import { createDrawn, createWatcher, film, type Picture, type Watcher } from './filmed.ts';
import { plainArena } from './practice.ts';

/** Metres in one picture. Going back for a hard deflection takes up to 1 in the slowest pictures here, and a jump is far more. */
const JUMP = 1.3;
const SHAPES = [21 / 9, 16 / 9, 1];
const HER = 'blue-1', HIM = 'red-1';
const rules = { halves: 2, secondsPerHalf: 9 };
const { length, width } = cfg('arenas.limits');
const inArena = (pitch: Arena['pitch']) => {
  const arena = plainArena({ pitch });
  return { ...arena, camera: cameraForWholePitch(arena) };
};
/** Many saved arenas only look different, and the camera goes the same way in all of those. */
const shapeOf = ({ pitch, goal, camera }: Arena) => JSON.stringify([pitch, goal, camera]);
const saved = savedArenas();
const arenas = [
  ...saved.filter((arena, i) => saved.findIndex((each) => shapeOf(each) === shapeOf(arena)) === i).map((arena) => [arena.id, arena] as const),
  ['the smallest arena', inArena({ length: length.min, width: width.min, corner: 1 })] as const,
  ['the largest arena', inArena({ length: length.max, width: width.max, corner: 2 })] as const,
];

/** Pictures come unevenly, as they do on a busy computer. */
function uneven(seed: number) {
  const random = createRandom(seed);
  return () => 0.004 + random() * 0.03;
}

/**
 * Everybody who watches, with the furthest that a ball or one of their people was from the middle of the picture: over 1 is out of
 * it. A view that moves also has to keep clear of the score and the hints, so there 1 is where those begin.
 */
function watch(arena: Arena, watchers: readonly Watcher[], during: (picture: Picture, time: number) => void = () => {}, playersPerSide = 2) {
  const drawn = createDrawn();
  const seen = watchers.map((watcher) => ({ watcher, furthest: 0, biggestMove: 0, last: undefined as Vector3 | undefined }));
  let time = 0;
  film(setUp(arena, 3, playersPerSide, rules), uneven(3), (picture) => {
    time += picture.seconds;
    during(picture, time);
    const balls = drawn.balls(picture);
    const players = drawn.players(picture);
    for (const each of seen) {
      const { watcher } = each;
      watcher.look(picture);
      each.biggestMove = Math.max(each.biggestMove, each.last?.distanceTo(watcher.camera.position) ?? 0);
      each.last = watcher.camera.position.clone();
      // For a new half the ball is suddenly in the middle. The camera slides there, and nobody can play yet.
      const { clock } = picture.now;
      if (clock?.phase === 'kick-off' && clock.phaseTime < cfg('camera.keepIn.easeSeconds')) continue;
      const people = watcher.chosen.people.flatMap((id) => players.get(id) ?? []);
      const { side, top, bottom } = cameraView(watcher.chosen.settings.view).still ? { side: 1, top: 1, bottom: 1 } : edges('must', watcher.aspect);
      const heads = people.map((feet) => feet.clone().setY(feet.y + cfg('game.player.height')));
      for (const at of [...balls, ...people, ...heads]) {
        const { x, y } = watcher.see(at);
        each.furthest = Math.max(each.furthest, Math.abs(x) / side, y / top, -y / bottom);
      }
    }
  });
  return seen.map(({ watcher, furthest, biggestMove }) => ({
    who: `${watcher.chosen.settings.view}, ${watcher.aspect.toFixed(2)}, ${watcher.chosen.people.length} people`, furthest, biggestMove,
  }));
}

/** How far the picture reaches past the painted cloth, and how far the camera is under the line that keeps the crowd below the pitch. */
function pastTheEdges(arena: Arena, camera: PerspectiveCamera) {
  const { z, halfWidth, horizon } = backdrop(arena, 0.96);
  const { height, distance } = arena.camera;
  const pitchEdge = arena.pitch.width / 2 + 0.2;
  const depth = new Vector3(camera.position.x, horizon, z).applyMatrix4(camera.matrixWorldInverse).z * -1;
  const reach = depth * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
  return {
    cloth: Math.abs(camera.position.x) + reach - halfWidth,
    crowd: ((camera.position.z - pitchEdge) * height) / (distance - pitchEdge) - camera.position.y,
  };
}

describe.each(arenas)('a whole match in %s', (_id, arena) => {
  it('always has the ball and the people in the picture, and never jumps or shows where the scenery ends', () => {
    const watchers = cameraViewIds().flatMap((view) => SHAPES.flatMap((aspect) =>
      [[HER], [HER, HIM]].map((people) => createWatcher(arena, aspect, { view, calm: false }, people))));
    const worst = { cloth: -Infinity, crowd: -Infinity };
    const results = watch(arena, watchers, () => {
      for (const { camera } of watchers) {
        const { cloth, crowd } = pastTheEdges(arena, camera);
        worst.cloth = Math.max(worst.cloth, cloth);
        worst.crowd = Math.max(worst.crowd, crowd);
      }
    });

    for (const { who, furthest, biggestMove } of results) {
      expect(furthest, `out of the picture: ${who}`).toBeLessThan(1);
      expect(biggestMove, `metres in one picture: ${who}`).toBeLessThan(JUMP);
    }
    expect(worst.cloth, 'metres past the painted sky').toBeLessThan(0);
    expect(worst.crowd, 'metres under the heads of the crowd').toBeLessThan(0.01);
  }, 60_000);
});

it('keeps everything in while she changes the view again and again', () => {
  const arena = plainArena();
  const views = cameraViewIds();
  const watcher = createWatcher(arena, 16 / 9, { view: 'close', calm: false }, [HER]);
  const [result] = watch(arena, [watcher], (_picture, time) => {
    watcher.chosen.settings = { view: views[Math.floor(time / 3) % views.length] ?? '', calm: false };
  });
  expect(result?.furthest).toBeLessThan(1);
  expect(result?.biggestMove).toBeLessThan(1);
}, 60_000);

it('does not jump when somebody else becomes hers in the middle of play', () => {
  const arena = plainArena();
  const watcher = createWatcher(arena, 16 / 9, { view: 'close', calm: false }, [HER]);
  const [result] = watch(arena, [watcher], (_picture, time) => {
    watcher.chosen.people = [time % 4 < 2 ? HER : 'blue-0'];
  });
  expect(result?.biggestMove).toBeLessThan(1);
}, 60_000);

it.each(['follow', 'close'])('looks the same in %s at 30, 60 and 144 pictures a second', (view) => {
  const arena = plainArena();
  const path = (perSecond: number) => {
    const watcher = createWatcher(arena, 16 / 9, { view, calm: false }, [HER]);
    const places: Vector3[] = [];
    let pictures = 0;
    film(setUp(arena, 5, 2, rules), () => 1 / perSecond, (picture) => {
      watcher.look(picture);
      // Six times a second falls on a picture at each of these.
      if (++pictures % (perSecond / 6) === 0) places.push(watcher.camera.position.clone());
    });
    return places;
  };
  const [slow, usual, fast] = [path(30), path(60), path(144)];
  expect(usual.length).toBeGreaterThan(100);
  for (const other of [slow, fast]) {
    const apart = usual.map((at, i) => at.distanceTo(other[i] ?? at));
    // From some 12 metres away, that is next to nothing. The guarantee steps in at a different moment in each. Ten other matches gave
    // up to 1.1 for a moment, and 0.13 on average.
    expect(Math.max(...apart)).toBeLessThan(1.3);
    expect(apart.reduce((sum, each) => sum + each, 0) / apart.length).toBeLessThan(0.15);
  }
}, 60_000);

it('changes nothing about the match', () => {
  const arena = plainArena();
  const setup = setUp(arena, 7, 2, rules);
  const alone = film(setup, uneven(1), () => {});
  const views = cameraViewIds();
  const watcher = createWatcher(arena, 16 / 9, { view: 'follow', calm: false }, [HER]);
  let pictures = 0;
  const watched = film(setup, uneven(1), (picture) => {
    watcher.chosen.settings = { view: views[Math.floor(++pictures / 100) % views.length] ?? '', calm: pictures % 900 > 700 };
    watcher.look(picture);
  });
  expect(watched).toEqual(alone);
}, 60_000);
