import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { hintsFor } from '../../src/game/hud/hints.ts';
import type { MatchEvent } from '../../src/simulation/types.ts';
import { launch, only, type Practice, practice, put, types, versus, withBall } from './practice.ts';

describe('with the ball at her feet', () => {
  it('X charges while it is held, and shoots when it is let go', () => {
    const game = practice();
    withBall(game, 0, 0, 'right');
    expect(types(game.play(0.4, { shoot: true }))).not.toContain('kick');
    expect(game.ann.charge).toBeCloseTo(0.4 / cfg('game.ball.shotChargeSeconds'), 1);
    expect(only(game.play(1 / 60), 'kick')).toHaveLength(1);
    expect(game.ann.charge).toBe(0);
  });

  it('X also charges if it was held since before the ball came', () => {
    const game = practice();
    put(game, -4, 0, 'right');
    game.play(1, { shoot: true, move: { x: 1, z: 0 } });
    expect(game.ann.charge).toBeGreaterThan(0);
    expect(types(game.play(1 / 60))).toContain('kick');
  });

  it('a tap of X is a proper shot, and holding it makes a harder one', () => {
    const [quick, held] = [0.05, 1].map((time) => {
      const game = practice();
      withBall(game, 0, 0, 'right');
      game.play(time, { shoot: true });
      game.play(1 / 60);
      return Math.hypot(game.ball.velocity.x, game.ball.velocity.z);
    });
    expect(quick).toBeGreaterThanOrEqual(cfg('game.ball.shotSpeedMin') - 0.5);
    expect(held).toBeCloseTo(cfg('game.ball.shotSpeedMax'), 0);
  });

  it('C flicks it up into her hands', () => {
    const game = practice();
    withBall(game, 0, 0, 'right');
    expect(types(game.tap('special'))).toContain('flick');
    game.play(0.3);
    expect(game.ball.held).toBe('hands');
    expect(game.ball.position.y).toBeCloseTo(cfg('game.player.handHeight'), 1);
  });
});

describe('with the ball in her hands', () => {
  it('X throws it at the hoop, and in', () => {
    const game = practice();
    withBall(game, 4, 1, 'right', 'hands');
    const events = [...game.tap('shoot'), ...game.play(2)];
    expect(only(events, 'hoop')).toHaveLength(1);
  });

  it('C puts it down', () => {
    const game = practice();
    withBall(game, 0, 0, 'right', 'hands');
    game.tap('special');
    game.play(0.3);
    expect(game.ball).toMatchObject({ held: 'feet', holder: 'ann' });
    expect(game.ball.position.y).toBeCloseTo(cfg('game.ball.radius'), 1);
  });

  it('it drops to her feet after a few seconds', () => {
    const game = practice();
    withBall(game, 0, 0, 'right', 'hands');
    game.play(cfg('game.player.carrySeconds') - 0.6);
    expect(game.ball.held).toBe('hands');
    game.play(0.7);
    expect(game.ball.held).toBe('feet');
  });
});

describe('without the ball', () => {
  it.each(['pass', 'shoot', 'special'] as const)('%s jumps at once', (button) => {
    const game = practice();
    put(game, -5, 3, 'right');
    expect(types(game.play(1 / 60, { [button]: true }))).toContain('jump');
    expect(game.ann.position.y).toBeGreaterThan(0);
  });

  it('X catches a ball in the air, and only X', () => {
    const caught = (['pass', 'shoot', 'special'] as const).map((button) => {
      const game = practice();
      launch(game, { x: 0, y: 2.6, z: 0 }, { x: 0, y: 0, z: 0 });
      put(game, 0.3, 0, 'right');
      return types([...game.tap(button), ...game.play(0.2)]).includes('catch');
    });
    expect(caught).toEqual([false, true, false]);
  });

  it('counts a press just before the ball reaches her as a first touch, not a jump', () => {
    const game = practice();
    launch(game, { x: 1.4, y: 0.18, z: 0 }, { x: -3, y: 0, z: 0 });
    put(game, 0, 0, 'right');
    game.play(0.05);
    const events = [...game.tap('shoot'), ...game.play(0.1)];
    expect(types(events)).toContain('kick');
    expect(types(events)).not.toContain('jump');
  });
  it.each(['pass', 'shoot', 'special'] as const)('%s pressed too soon on the way to the ball still gets it, and does not hop over it', (button) => {
    const right = { move: { x: 1, z: 0 } };
    for (let early = 1.8; early <= 3.2; early += 0.2) {
      const game = practice();
      put(game, -early, 0.4, 'right');
      game.play(0.1, right);
      const events = [...game.tap(button, right.move), ...game.play(0.8, right)];
      expect(types(events), `pressed ${early.toFixed(1)} m away`).toContain('control');
    }
  });

  it('X held from a hop onto the ball charges a shot', () => {
    const game = practice();
    put(game, -2.4, 0, 'right');
    game.play(0.1, { move: { x: 1, z: 0 } });
    game.play(0.6, { move: { x: 1, z: 0 }, shoot: true });
    expect(game.ann.charge).toBeGreaterThan(0);
    expect(types(game.play(1 / 60))).toContain('kick');
  });
});

/** Joe is on her team, further up the pitch. */
function withFriend() {
  const game = practice({
    players: [{ id: 'ann', team: 'blue', role: 'player' }, { id: 'joe', team: 'blue', role: 'player' }, { id: 'bo', team: 'red', role: 'player' }],
    attacks: { blue: ['right'], red: ['left'] },
  });
  const [, joe, bo] = game.match.state.players;
  Object.assign(joe!.position, { x: 7.5, z: 1 });
  Object.assign(bo!.position, { x: -8, z: 4 });
  return game;
}

describe('the words for the buttons on the screen', () => {
  const does: Record<string, (game: Practice, events: MatchEvent[]) => boolean> = {
    Pass: (_, events) => [...only(events, 'control'), ...only(events, 'catch')].some(({ player }) => player === 'joe'),
    'Shoot (hold)': (_, events) => types(events).includes('kick'),
    'Flick up': ({ ball }) => ball.held === 'hands',
    'Wall pass': (_, events) => types(events).includes('wall') && types(events).includes('control'),
    Throw: (_, events) => types(events).includes('hoop'),
    'Put it down': (_, events) => types(events).includes('control'),
    Tackle: (_, events) => types(events).includes('tackle'),
    Catch: (_, events) => types(events).includes('catch'),
    Jump: (_, events) => types(events).includes('jump') && !types(events).includes('catch'),
  };
  // Near the hoop, and the ball either hers or just overhead.
  const moments: Record<string, (game: Practice) => void> = {
    'at her feet': (game) => withBall(game, 4, 1, 'right'),
    'in her hands': (game) => withBall(game, 4, 1, 'right', 'hands'),
    'at her feet by a wall': (game) => withBall(game, 0, 3.3, 'camera'),
    'in her hands by a wall': (game) => withBall(game, 6.3, 3.4, 'right', 'hands'),
    'not with her': (game) => {
      launch(game, { x: 0, y: 2.6, z: 0 }, { x: 0, y: 0, z: 0 });
      put(game, 0.3, 0, 'right');
    },
  };
  const games = { practice, 'a match': () => versus(), 'a match with a teammate in front': withFriend };
  const all = Object.entries(games).flatMap(([where, start]) => Object.entries(moments).map(([when, arrange]) => ({ where, when, start, arrange })));

  it.each(all)('are true in $where with the ball $when', ({ start, arrange }) => {
    const fresh = () => {
      const game = start();
      arrange(game);
      return game;
    };
    const { match } = fresh();
    const pass = match.passNow('ann');
    const hints = hintsFor(match.state, 'ann', pass);
    for (const button of ['pass', 'shoot', 'special'] as const) {
      const words = hints[button]?.does;
      if (words === undefined) {
        expect([button, pass]).toEqual(['pass', 'keep']);
        continue;
      }
      const game = fresh();
      const events = [...game.tap(button), ...game.play(words === 'Throw' ? 2 : 1)];
      expect(does[words]?.(game, events), `${button}: ${words}`).toBe(true);
    }
  });

  it('tell her when to let go while she charges a shot, and not before the bar is well on its way', () => {
    const game = practice();
    withBall(game, 4, 1, 'right');
    const words = () => {
      const { run: _always, ...others } = hintsFor(game.match.state, 'ann', game.match.passNow('ann'));
      return Object.values(others).map(({ does: text }) => text);
    };
    game.play(0.1, { shoot: true });
    expect(words()).toContain('Shoot (hold)');
    game.play(0.4, { shoot: true });
    expect(words()).toEqual(['Let go in the green!']);
    game.play(0.5, { shoot: true });
    expect(words()).toEqual(['Too much! Let go!']);
  });
});

it('gathers a loose ball by running to it', () => {
  const game = practice();
  put(game, -2, 0, 'right');
  expect(types(game.play(0.5, { move: { x: 1, z: 0 } }))).toContain('control');
  expect(game.ball).toMatchObject({ held: 'feet', holder: 'ann' });
});

it('does not let the ball stick back to her when she kicks it on the run', () => {
  const game = practice();
  withBall(game, -5, 0, 'right');
  game.play(0.3, { move: { x: 1, z: 0 } });
  const events = [...game.tap('shoot', { x: 1, z: 0 }), ...game.play(0.5, { move: { x: 1, z: 0 } })];
  expect(types(events)).toContain('kick');
  expect(types(events)).not.toContain('control');
});

it('never makes the ball jump to her, however far away it is', () => {
  const game = practice();
  withBall(game, 0, 0, 'right');
  game.ann.position.x = -3;
  game.ball.position.x = 8;
  game.play(1 / 60);
  expect(game.ball.position.x).toBeLessThan(8);
  expect(game.ball.position.x).toBeGreaterThan(7);
});
