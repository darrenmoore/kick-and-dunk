import { afterEach, describe, expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { createSteadyHints } from '../../src/game/hud/hints.ts';
import type { PassKind } from '../../src/simulation/types.ts';
import { createWorld } from '../../src/simulation/world.ts';
import { launch, only, plainArena, type Practice, practice, put, types, versus, withBall } from './practice.ts';

const STEP = 1 / 60;
const HELD = ['feet', 'hands'] as const;
const { length, width } = plainArena().pitch;
const RIGHT = { x: 1, z: 0 };

afterEach(resetCfg);

/** Presses pass as fast as anybody can, going this way all the time. */
const mash = (game: Practice, time: number, move = { x: 0, z: 0 }) =>
  Array.from({ length: Math.round(time * 30) }, () => [...game.play(STEP, { pass: true, move }), ...game.play(STEP, { move })]).flat();

describe('a pass with nobody that way and no wall close by', () => {
  it.each(HELD)('leaves the ball in her %s, and still answers on the next step', (held) => {
    const game = practice();
    withBall(game, 0, 0, 'right', held);
    expect(only(game.play(STEP, { pass: true }), 'touch')).toMatchObject([{ player: 'ann' }]);
    game.play(0.5);
    expect(game.ball).toMatchObject({ holder: 'ann', held });
  });

  it.each(HELD)('never loses it from her %s however often it is pressed, running anywhere', (held) => {
    setCfg('game.player.carrySeconds', 99);
    // Only the middle, where no wall is close enough.
    for (const move of [{ x: 0, z: 0 }, RIGHT, { x: -1, z: 0 }, { x: 0.7, z: 0.7 }, { x: 0, z: -1 }]) {
      const game = practice();
      withBall(game, -move.x, -move.z, 'right', held);
      const events = mash(game, 0.35, move);
      expect(types(events)).not.toContain('pass');
      expect(types(events)).not.toContain('throw');
      expect(game.ball.holder).toBe('ann');
    }
  });

  it('is one touch at a time, however fast she presses', () => {
    const game = practice();
    withBall(game, 0, 0, 'right');
    expect(only(mash(game, 0.25), 'touch')).toHaveLength(1);
  });

  it('moves the ball out in front of her and back', () => {
    const game = practice();
    withBall(game, 0, 0, 'right');
    game.tap('pass');
    const ahead = Array.from({ length: 30 }, () => {
      game.play(STEP);
      return game.ball.position.x;
    });
    expect(Math.max(...ahead)).toBeGreaterThan(cfg('game.ball.dribble.ahead') + 0.15);
    expect(ahead.at(-1)).toBeCloseTo(cfg('game.ball.dribble.ahead'), 1);
  });

  it('cannot score in her own goal, and does not go into it from further away', () => {
    for (const away of [0.75, 1, 2, 4]) {
      const game = versus();
      Object.assign(game.kim.position, { x: 0, z: 4 });
      withBall(game, -length / 2 + away, 0, 'left');
      expect(types(mash(game, 1))).not.toContain('goal');
      expect(game.ball.holder).toBe('ann');
    }
  });
});

describe('a pass at a wall', () => {
  /** She stands this far from the far wall, and looks at it. */
  const atWall = (away: number, held: (typeof HELD)[number] = 'feet') => {
    const game = practice();
    withBall(game, 0, -width / 2 + away, 'back', held);
    return game;
  };

  it.each(HELD)('comes back from a wall close in front of her when it was in her %s', (held) => {
    for (const away of [0.6, 1, 1.5, 2, 2.5]) {
      const game = atWall(away, held);
      const events = [...game.tap('pass'), ...game.play(1.2)];
      expect(types(events), `${away} m away`).toContain('wall');
      expect(only(events, 'control'), `${away} m away`).toHaveLength(1);
      expect(game.ball.holder).toBe('ann');
    }
  });

  // With the arrow keys, half-way between along the wall and at it.
  const diagonal = { x: 0.7, z: -0.7 };
  const nothing = { x: 0, z: 0 };
  it.each([
    ['lets go of everything', nothing], ['turns round', { x: -0.7, z: 0.7 }], ['turns away from the wall', { x: 0, z: 1 }], ['runs on', diagonal],
  ])('comes back to her when she only pressed by mistake and %s', (_, next) => {
    for (const away of [1.6, 2, 2.4, 2.8]) for (const after of [0, 0.1, 0.2]) {
      const game = practice();
      withBall(game, 0, -width / 2 + away + 0.7, 'back');
      game.play(0.2, { move: diagonal });
      expect(game.match.passNow('ann')).toBe('wall');
      game.tap('pass', diagonal);
      game.play(after, { move: diagonal });
      game.play(1.5, { move: next });
      expect(game.ball.holder, `${away} m away, ${after} s later`).toBe('ann');
    }
  });

  it('is never lost when she presses in the air by a wall or in a corner', () => {
    for (const x of [0, length / 2 - 1.2]) for (let wait = 0.05; wait < 0.6; wait += 0.05) {
      const game = practice();
      launch(game, { x, y: 2.6, z: -width / 2 + 0.9 }, { x: 0, y: 0, z: 0 });
      put(game, x, -width / 2 + 0.9, 'back');
      expect(types([...game.tap('shoot'), ...game.play(0.05)])).toContain('catch');
      game.play(wait);
      game.tap('pass');
      game.play(1.2);
      expect(game.ball.holder, `${wait.toFixed(2)} s after the catch at ${x}`).toBe('ann');
    }
  });

  it('works for a slow pass too', () => {
    for (const speed of [5, 7, 20]) {
      setCfg('game.ball.passSpeed', speed);
      expect(atWall(2.4).match.passNow('ann'), `${speed} m/s`).toBe('wall');
    }
  });

  it('is only a touch when the wall is further away than the setting says', () => {
    const { near } = cfg('game.wallPass');
    expect(types(atWall(near + 1).tap('pass'))).toContain('touch');
    setCfg('game.wallPass.near', near + 1);
    expect(types(atWall(near + 1).tap('pass'))).toContain('pass');
  });

  it('gets round somebody: she plays it at the wall, runs on beside it and gets it back', () => {
    const game = versus();
    withBall(game, -2, -width / 2 + 2.8, 'right');
    Object.assign(game.bo.position, { x: 1.2, z: -width / 2 + 3.4 });
    // The arrow keys can only go half-way between along the wall and at it.
    const away = { x: 0.7, z: -0.7 };
    game.play(0.25, { move: RIGHT });
    game.play(0.08, { move: away });
    const events = [...game.tap('pass', away), ...game.play(1, { move: RIGHT })];
    expect(types(events)).toContain('wall');
    expect(only(events, 'control')).toMatchObject([{ player: 'ann' }]);
    expect(game.ball.holder).toBe('ann');
    expect(game.ann.position.x).toBeGreaterThan(game.bo.position.x + 1);
  });

  it('is not played off a post beside a wall, in any arena', () => {
    for (const arena of savedArenas()) {
      const game = practice({ arena });
      const { ends } = createWorld(arena).shape;
      for (const { goal, direction } of ends) for (const side of [-1, 1]) for (const back of [0.8, 1.2, 1.6]) {
        withBall(game, goal.x - direction * back, side * goal.halfWidth, direction > 0 ? 'right' : 'left');
        expect(game.match.passNow('ann'), `${arena.id}, ${back} m from the post`).toBe('keep');
      }
    }
  });

  it('is not played along the wall or into a goal, where it would only be gone', () => {
    const places: [number, number, 'right' | 'left'][] = [[0, -width / 2 + 0.5, 'right'], [length / 2 - 2, 0, 'right'], [-length / 2 + 2, 0, 'left']];
    for (const [x, z, facing] of places) {
      const game = practice();
      withBall(game, x, z, facing);
      expect(types(game.tap('pass')), `${x}, ${z}`).toEqual(['touch']);
    }
  });
});

describe('a pass to her own side', () => {
  it.each(HELD)('goes to her keeper from her %s if she faces them, and not if she only runs back that way', (held) => {
    const game = versus();
    const from = game.kim.position.x + 6;
    withBall(game, from, 0, 'left', held);
    expect(game.match.passNow('ann')).toBe('mate');
    const events = [...game.tap('pass'), ...game.play(1)];
    expect(only(events, 'catch').filter(({ player }) => player === 'kim')).toHaveLength(1);

    const other = versus();
    withBall(other, from, 3, 'left', held);
    expect(types(other.tap('pass'))).toContain('touch');
    expect(other.ball.holder).toBe('ann');
  });

  it('does not go the length of the pitch to her keeper, or past an opponent: she only turned round', () => {
    const { keeperNear } = cfg('game.aim');
    const far = versus();
    withBall(far, far.kim.position.x + keeperNear + 1, 0, 'left');
    expect(types(far.tap('pass'))).toEqual(['touch']);

    for (const [ahead, aside] of [[1, 0], [3, 1], [5, -1]] as const) {
      const near = versus();
      const x = near.kim.position.x + 6;
      withBall(near, x, 0, 'left');
      Object.assign(near.bo.position, { x: x - ahead, z: aside });
      expect(near.match.passNow('ann'), `${ahead} m ahead`).toBe('keep');
    }
  });
});

describe('the hint for pass', () => {
  it('says what the button then does, wherever she is and whichever way she looks', () => {
    const seen = new Set<string>();
    for (let x = -8; x <= 8; x += 2) for (let z = -5; z <= 5; z += 1) for (const facing of ['right', 'left', 'camera', 'back'] as const) {
      const game = versus();
      withBall(game, x, z, facing);
      if (game.ball.holder !== 'ann') continue;
      const kind = game.match.passNow('ann');
      const events = types(game.play(STEP, { pass: true }));
      seen.add(`${kind} ${events.find((type) => type === 'pass' || type === 'touch')}`);
    }
    expect([...seen].sort()).toEqual(['keep touch', 'mate pass', 'wall pass']);
  }, 30_000);

  it('asking changes nothing in the match', () => {
    const game = practice();
    withBall(game, 0, -width / 2 + 2, 'back');
    const before = structuredClone(game.match.state);
    game.match.passNow('ann');
    expect(game.match.state).toEqual(before);
  });

  it('does not flicker as she runs past a wall', () => {
    const game = practice();
    withBall(game, 0, 0, 'right');
    const steady = createSteadyHints();
    const said = (now: PassKind, times: number) => Array.from({ length: times }, () => steady(game.match.state, 'ann', now, STEP)).at(-1)?.pass?.does;
    expect(said('keep', 1)).toBeUndefined();
    for (let i = 0; i < 20; i++) expect([said('wall', 5), said('keep', 5)]).toEqual([undefined, undefined]);
    expect(said('wall', 30)).toBe('Wall pass');
    for (let i = 0; i < 20; i++) expect([said('keep', 5), said('wall', 5)]).toEqual(['Wall pass', 'Wall pass']);
    expect(said('keep', 60)).toBeUndefined();
  });
});

describe('a pass with an opponent right beside the ball', () => {
  /** Ann plays it to Kim, 6 m to the right of her, with Bo standing here. */
  const passWithBoAt = (x: number, z: number) => {
    const game = versus(null, { players: [
      { id: 'ann', team: 'blue', role: 'player' }, { id: 'kim', team: 'blue', role: 'player' },
      { id: 'bo', team: 'red', role: 'player' }, { id: 'lee', team: 'red', role: 'keeper' },
    ] });
    withBall(game, 0, 0, 'right');
    game.kim.position = { x: 6, y: 0, z: 0 };
    const { x: ballX } = game.ball.position;
    game.bo.position = { x: ballX + x, y: 0, z };
    game.all(1 / 60, { ann: { pass: true, move: RIGHT } });
    game.all(0.8);
    return game.ball.holder;
  };

  it('gets away from somebody who is already behind it', () => {
    expect(passWithBoAt(-0.1, 0.6)).toBe('kim');
  });

  it('is still caught by somebody in the way', () => {
    expect(passWithBoAt(0.9, 0.2)).toBe('bo');
  });
});
