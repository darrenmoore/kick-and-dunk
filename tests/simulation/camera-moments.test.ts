import { PerspectiveCamera, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Arena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { cameraMoment, cameraMomentIds } from '../../src/content/lookup.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import { createDirector } from '../../src/presentation/camera/director.ts';
import { crowdLine, paintedCloth } from '../../src/presentation/camera/rig.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchEvent, MatchState, Phase } from '../../src/simulation/types.ts';
import { setUp } from './bots.ts';
import { createWatcher, film } from './filmed.ts';
import { plainArena } from './practice.ts';

const HER = 'blue-1', HIM = 'red-1';
const FRAME = 1 / 60;
const usual = plainArena();

/** A match in which nothing happens by itself, and a camera in front of it. */
function atMatch({ arena = usual, aspect = 16 / 9, view = 'follow', calm = false } = {}) {
  const { state } = createMatch(setUp(arena, 1));
  const camera = new PerspectiveCamera(50, aspect);
  const chosen = { view, calm };
  const director = createDirector({ arena, people: () => [HER], settings: () => chosen, towards: () => 'right' });
  const phase = (to: Phase) => state.clock && Object.assign(state.clock, { phase: to, phaseTime: 0 });
  const put = (id: string, x: number, z: number) => Object.assign(state.players.find((each) => each.id === id)?.position ?? {}, { x, z });
  const wait = (seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < seconds / FRAME; i++) {
      director.update(camera, state, state, 1, FRAME);
      camera.updateMatrixWorld();
      each();
    }
  };
  return {
    state, camera, director, chosen, phase, put, wait,
    /** She has just put it in, from there, after a few seconds of play. */
    scores(x: number, z: number, event: Partial<Extract<MatchEvent, { type: 'goal' | 'hoop' }>> = {}) {
      phase('play');
      put(HER, x, z);
      wait(2);
      phase('scored');
      director.onEvent({ type: 'goal', side: 'right', team: 'blue', player: HER, points: 1, long: false, ball: 0, at: { x: 9, y: 0.5, z: 0 }, ...event }, state);
    },
    see: (x: number, y: number, z: number) => new Vector3(x, y, z).project(camera),
  };
}

function fromHome(camera: PerspectiveCamera, arena: Arena): number {
  const home = new PerspectiveCamera(50, camera.aspect);
  aimArenaCamera(home, arena);
  return camera.position.distanceTo(home.position);
}

/** Metres that the sides of the picture reach past the painted cloth, wherever the ground does not hide it. Worked out from the real camera. */
function pastTheCloth(camera: PerspectiveCamera, arena: Arena): number {
  const cloth = paintedCloth(arena);
  let worst = -Infinity;
  for (const side of [-1, 1]) for (let y = -1; y <= 1; y += 0.1) {
    const way = new Vector3(side, y, 0.5).unproject(camera).sub(camera.position);
    if (way.z >= 0) return Infinity;
    const at = camera.position.clone().addScaledVector(way, (cloth.z - camera.position.z) / way.z);
    if (at.y > -0.01) worst = Math.max(worst, Math.abs(at.x) - cloth.halfWidth);
  }
  return worst;
}

const LENGTHS = cameraMoment('score');
const THERE = LENGTHS.after + LENGTHS.in;
/** Real seconds from a score to the kick-off phase, slow motion included, as show.ts has it. */
const TO_KICK_OFF = cfg('game.match.scoredSeconds') + 0.25;

describe('a score by her team', () => {
  it('shows her from close by, under the big words, and is back before everybody is put in place', () => {
    for (let angle = 0; angle < LENGTHS.angles.length; angle++) {
      const { camera, director, wait, scores, see } = atMatch();
      scores(6, 1);
      expect(director.near).toBeGreaterThan(0.5);
      wait(THERE + 0.1);
      expect(director.showing).toBe('score');
      const [head, feet] = [see(6, cfg('game.player.height'), 1), see(6, 0, 1)];
      expect(head.y - feet.y).toBeGreaterThan(0.6);
      expect(head.y).toBeLessThan(0.05);
      expect(feet.y).toBeGreaterThan(-1);
      expect(Math.abs(head.x)).toBeLessThan(0.4);
      wait(TO_KICK_OFF - THERE - 0.1);
      expect(fromHome(camera, usual)).toBeLessThan(0.2);
    }
  });

  it('shows the keeper it fooled before her, and is back just as early', () => {
    const { camera, director, state, wait, put, scores, see } = atMatch();
    put(HIM, 7, 1);
    scores(5, -1);
    const fooled = (player: string) => director.onEvent({ type: 'fooled', player, how: 'wrong-way', at: { x: 7, y: 0, z: 1 } }, state);
    fooled(HIM);
    wait(0.9);
    const nextTo = (x: number, z: number) => Math.abs(see(x, 0.7, z).x);
    expect(nextTo(7, 1)).toBeLessThan(0.4);
    expect(nextTo(7, 1)).toBeLessThan(nextTo(5, -1));
    wait(1.1);
    expect(nextTo(5, -1)).toBeLessThan(0.4);
    expect(nextTo(5, -1)).toBeLessThan(nextTo(7, 1));
    wait(TO_KICK_OFF - 2);
    expect(fromHome(camera, usual)).toBeLessThan(0.2);
  });

  it('is not seen from the same side every time', () => {
    const turns = LENGTHS.angles.map(() => {
      const { camera, scores, wait } = atMatch();
      scores(2, 1);
      wait(THERE);
      return camera.rotation.reorder('YXZ').y.toFixed(3);
    });
    expect(new Set(turns).size).toBe(LENGTHS.angles.length);
  });

  it('is about whoever scored, such as her keeper', () => {
    const { put, scores, see, wait } = atMatch();
    put('blue-0', -5, 1);
    scores(6, 1, { player: 'blue-0' });
    wait(THERE);
    expect(Math.abs(see(-5, 0.7, 1).x)).toBeLessThan(0.4);
  });

  it('is hers when it went in off their keeper, but nobody is shown for an own goal', () => {
    const own = atMatch();
    own.scores(6, 1, { player: HIM });
    own.wait(THERE);
    expect(own.director.showing).toBeUndefined();

    const off = atMatch();
    off.phase('play');
    off.director.onEvent({ type: 'kick', player: HER, ball: 0, strength: 1, at: { x: 6, y: 0, z: 1 } }, off.state);
    off.scores(6, 1, { player: HIM });
    off.wait(THERE);
    expect(off.director.showing).toBe('score');
  });

  it.each([
    ['the others score', {}, { team: 'red', player: HIM }], ['the picture is calm', { calm: true }, {}], ['she likes the whole pitch', { view: 'whole' }, {}],
  ] as const)('has no close-up when %s', (_when, settings, event) => {
    const { director, wait, scores } = atMatch(settings);
    scores(6, 1, event);
    const { near } = director;
    wait(3, () => {
      expect(director.showing).toBeUndefined();
      expect(director.near).toBeGreaterThanOrEqual(near - 0.01);
    });
  });

  it('comes even while the picture is still pushed in for her super move', () => {
    const { director, state, wait, scores, phase } = atMatch();
    const winds = (player: string) => director.onEvent({ type: 'move', move: 'rocket-kick', player, stage: 'start', at: { x: 0, y: 0, z: 0 } }, state);
    phase('play');
    wait(2);
    const usually = director.near;
    winds(HIM);
    wait(0.5);
    expect(director.near, 'not for theirs').toBeCloseTo(usually, 1);
    winds(HER);
    wait(0.8);
    expect(director.near).toBeLessThan(usually * 0.92);
    scores(6, 1);
    wait(THERE);
    expect(director.showing).toBe('score');
  });

  it('has none in practice, where play goes on', () => {
    const { state, director, scores, wait } = atMatch();
    state.clock = null;
    scores(6, 1);
    wait(1);
    expect(director.showing).toBeUndefined();
  });

  it('stops at once for a calmer picture', () => {
    const { camera, chosen, wait, scores } = atMatch();
    scores(6, 1);
    wait(THERE);
    chosen.calm = true;
    wait(FRAME);
    expect(fromHome(camera, usual)).toBeLessThan(1e-9);
    chosen.calm = false;
    wait(FRAME);
    expect(fromHome(camera, usual)).toBeLessThan(0.5);
  });
});

it.each(['score', 'kick-off'])('glides back out of %s when she changes to the whole pitch in the middle of it', (id) => {
  const { camera, chosen, director, wait, scores } = atMatch();
  if (id === 'score') scores(6, 1);
  else {
    wait(0.1);
    director.play(id);
  }
  wait(THERE);
  chosen.view = 'whole';
  let last = camera.position.clone();
  let furthest = 0;
  wait(cfg('camera.cutSeconds') + 0.1, () => {
    furthest = Math.max(furthest, camera.position.distanceTo(last));
    last = camera.position.clone();
  });
  expect(furthest).toBeGreaterThan(0);
  expect(furthest, 'metres in one picture').toBeLessThan(2.5);
  expect(director.holds).toBe(false);
  expect(fromHome(camera, usual)).toBeLessThan(1e-9);
});

describe('the look round before the first kick-off', () => {
  let match: ReturnType<typeof atMatch>;
  beforeEach(() => {
    match = atMatch();
    match.wait(0.1);
    expect(match.director.play('kick-off')).toBe(true);
  });

  it('holds the match up for about two seconds, and is over before the whistle', () => {
    const { camera, director, wait } = match;
    let held = 0;
    wait(4, () => (held += director.holds ? FRAME : 0));
    expect(held).toBeGreaterThan(1);
    expect(held).toBeLessThan(2.3);
    expect(fromHome(camera, usual)).toBeLessThan(0.01);
  });

  it('is gone in half a second when she skips it', () => {
    const { camera, director, wait } = match;
    wait(0.5);
    director.stop();
    expect(director.holds).toBe(false);
    wait(0.5);
    expect(fromHome(camera, usual)).toBeLessThan(0.01);
  });

  it('never comes in a calmer picture', () => {
    const { director, wait } = atMatch({ calm: true });
    expect(director.play('kick-off')).toBe(false);
    wait(0.1);
    expect(director.holds).toBe(false);
  });
});

it('comes nearer for a super during play, with the ball and her still in the picture', () => {
  const { director, phase, put, wait, see } = atMatch();
  phase('play');
  put(HER, 2, 1);
  wait(6);
  const { near } = director;
  expect(director.play('super')).toBe(true);
  wait(0.8, () => {
    for (const at of [see(2, 0, 1), see(0, 0.2, 0)]) expect(Math.max(Math.abs(at.x), Math.abs(at.y))).toBeLessThan(1);
  });
  expect(director.near).toBeLessThan(near - 0.03);
  wait(8);
  expect(director.near).toBeCloseTo(near, 1);
});

it('leans towards the goal while she has the ball', () => {
  const { state, camera, phase, put, wait } = atMatch();
  const hold = (ball: number | null) => void Object.assign(state.players.find(({ id }) => id === HER) ?? {}, { ball });
  phase('play');
  put(HER, 1, 1);
  hold(null);
  wait(5);
  const { x } = camera.position;
  hold(0);
  wait(5);
  expect(camera.position.x).toBeGreaterThan(x + 1);
});

const shapeOf = ({ pitch, goal, camera }: Arena) => JSON.stringify([pitch, goal, camera]);
const arenas = savedArenas().filter((arena, i, all) => all.findIndex((each) => shapeOf(each) === shapeOf(arena)) === i);

it.each(arenas.map((arena) => [arena.id, arena] as const))('never shows where the scenery of %s ends, nor the front crowd from behind, and never jumps', (_id, arena) => {
  const { length, width } = arena.pitch;
  const worst = { cloth: -Infinity, crowd: -Infinity, move: 0 };
  for (const aspect of [21 / 9, 16 / 9, 1]) for (const id of cameraMomentIds()) {
    const places = id === 'score' ? [-0.95, 0, 0.6, 0.95].flatMap((x) => [-0.9, 0, 0.9].map((z) => [(x * length) / 2, (z * width) / 2] as const)) : [[0, 0] as const];
    for (const [x, z] of places) for (let angle = 0; angle < cameraMoment(id).angles.length; angle++) {
      const { camera, director, phase, put, wait } = atMatch({ arena, aspect });
      if (id === 'score') phase('play');
      put(HER, x, z);
      wait(id === 'score' ? 2 : FRAME);
      if (id === 'score') phase('scored');
      director.play(id, id === 'score' ? { player: HER } : {});
      wait(FRAME);
      let last = camera.position.clone();
      wait(4, () => {
        worst.cloth = Math.max(worst.cloth, pastTheCloth(camera, arena));
        worst.crowd = Math.max(worst.crowd, crowdLine(arena, camera.position.z) - camera.position.y);
        worst.move = Math.max(worst.move, camera.position.distanceTo(last));
        last = camera.position.clone();
      });
    }
  }
  expect(worst.cloth, 'metres past the painted sky').toBeLessThan(0.01);
  expect(worst.crowd, 'metres under the heads of the crowd').toBeLessThan(0.01);
  // Going back to the whole pitch from a far corner is 25 metres in 0.9 seconds.
  expect(worst.move, 'metres in one picture').toBeLessThan(1.5);
});

it('changes nothing about the match', () => {
  const setup = setUp(usual, 7, 2, { halves: 1, secondsPerHalf: 20 });
  const alone = film(setup, () => 1 / 50, () => {});
  const watcher = createWatcher(usual, 16 / 9, { view: 'follow', calm: false }, [HER, HIM]);
  let shown = 0;
  const watched = film(setup, () => 1 / 50, (picture) => {
    for (const event of picture.events) watcher.director.onEvent(event, picture.now);
    watcher.look(picture);
    shown += watcher.director.showing ? 1 : 0;
  });
  expect(shown).toBeGreaterThan(0);
  expect(watched).toEqual(alone);
}, 60_000);
