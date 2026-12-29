import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { launch, plainArena, practice, put, types, withBall } from './practice.ts';

const right = { move: { x: 1, z: 0 } };
const left = { move: { x: -1, z: 0 } };

/** Ann with the ball sent far away, so that only she matters. */
function alone(change = {}) {
  const game = practice(change);
  launch(game, { x: -6, y: 0.18, z: -3 }, { x: 0, y: 0, z: 0 });
  put(game, 0, 0, 'right');
  return game;
}

describe('running', () => {
  it('moves on the very next step, is soon at full speed, and stops as quickly', () => {
    const { ann, play } = alone();
    play(1 / 60, right);
    expect(ann.position.x).toBeGreaterThan(0);
    play(0.2, right);
    expect(ann.velocity.x).toBeCloseTo(cfg('game.player.runSpeed'));
    play(0.2);
    expect(ann.velocity.x).toBeCloseTo(0);
  });

  it('turns right round and is running the other way in a quarter of a second', () => {
    const { ann, play } = alone();
    play(0.5, right);
    play(0.25, left);
    expect(ann.velocity.x).toBeLessThan(-0.8 * cfg('game.player.runSpeed'));
    expect(ann.facing).toBeCloseTo(-Math.PI / 2);
  });

  it('is no faster on a diagonal, and walks when a stick is half-way', () => {
    const { ann, play } = alone();
    play(0.5, { move: { x: 1, z: 1 } });
    expect(Math.hypot(ann.velocity.x, ann.velocity.z)).toBeCloseTo(cfg('game.player.runSpeed'));
    play(0.5, { move: { x: 0.5, z: 0 } });
    expect(ann.velocity.x).toBeCloseTo(cfg('game.player.runSpeed') / 2);
  });

  it('slides along a wall instead of sticking to it or going through', () => {
    const { ann, play } = alone();
    play(1.4, { move: { x: 0.7, z: -0.7 } });
    expect(ann.position.z).toBeCloseTo(-plainArena().pitch.width / 2 + cfg('game.player.radius'), 1);
    expect(ann.velocity.x).toBeGreaterThan(3);
  });

  it('is stopped by a goalpost but can run into the goal', () => {
    const { goal, pitch } = plainArena();
    const game = alone();
    const { ann, play } = game;
    put(game, 6, goal.width / 2 + 0.1, 'right');
    play(1, right);
    expect(ann.position.x).toBeLessThan(pitch.length / 2);
    put(game, 6, 0, 'right');
    play(1, right);
    expect(ann.position.x).toBeGreaterThan(pitch.length / 2);
    expect(ann.position.x).toBeLessThan(pitch.length / 2 + goal.depth);
  });

  it('is slippery on ice', () => {
    const ice = alone({ arena: plainArena({ floor: { ...plainArena().floor, grip: 0.1 } }) });
    ice.play(0.2, right);
    expect(ice.ann.velocity.x).toBeLessThan(1);
  });
});

describe('jumping', () => {
  it('goes as high as the setting says, and lands', () => {
    const { ann, play } = alone();
    let highest = 0;
    const events = Array.from({ length: 60 }, (_, i) => {
      const happened = play(1 / 60, { pass: i === 0 });
      highest = Math.max(highest, ann.position.y);
      return happened;
    }).flat();
    expect(highest).toBeCloseTo(cfg('game.player.jumpHeight'), 1);
    expect(ann.position.y).toBe(0);
    expect(types(events)).toEqual(['jump', 'land']);
  });

  it('remembers a press made just before landing, but not one made long before', () => {
    const airTime = 2 * Math.sqrt((2 * cfg('game.player.jumpHeight')) / cfg('game.player.gravity'));
    const jumps = (early: number) => {
      const { play, tap } = alone();
      tap('pass');
      play(airTime - early - 4 / 60);
      return types([...tap('pass'), ...play(0.5)]).filter((type) => type === 'jump').length;
    };
    expect(jumps(0.1)).toBe(1);
    expect(jumps(0.4)).toBe(0);
  });
});

it('does not let players run through each other', () => {
  const game = practice({
    players: [{ id: 'ann', team: 'blue', role: 'player' }, { id: 'bo', team: 'red', role: 'player' }],
    attacks: { blue: ['right'], red: ['left'] },
  });
  launch(game, { x: -6, y: 0.18, z: -3 }, { x: 0, y: 0, z: 0 });
  const [ann, bo] = game.match.state.players;
  ann!.position = { x: -2, y: 0, z: 0 };
  bo!.position = { x: 2, y: 0, z: 0 };
  const still = { pass: false, shoot: false, special: false, run: false };
  for (let i = 0; i < 120; i++) {
    game.match.step({ ann: { ...still, ...right }, bo: { ...still, ...left } });
    expect(bo!.position.x - ann!.position.x).toBeGreaterThan(cfg('game.player.radius') * 1.5);
  }
});

it('starts each team in its own half, facing the end it scores in', () => {
  const { match } = practice({
    players: [
      { id: 'ann', team: 'blue', role: 'player' }, { id: 'kim', team: 'blue', role: 'keeper' },
      { id: 'bo', team: 'red', role: 'player' }, { id: 'lee', team: 'red', role: 'keeper' },
    ],
    attacks: { blue: ['right'], red: ['left'] },
  });
  const [ann, kim, bo, lee] = match.state.players;
  expect(kim!.position.x).toBeLessThan(ann!.position.x);
  expect(ann!.position.x).toBeLessThan(0);
  expect(ann!.facing).toBeCloseTo(Math.PI / 2);
  expect(lee!.position.x).toBeGreaterThan(bo!.position.x);
  expect(bo!.position.x).toBeGreaterThan(0);
  expect(bo!.facing).toBeCloseTo(-Math.PI / 2);
});

it('keeps the ball just ahead of her as she runs and turns', () => {
  const game = practice();
  withBall(game, -4, 0, 'right');
  for (const command of [right, { move: { x: 0, z: 1 } }, left, { move: { x: 0, z: -1 } }]) {
    game.play(0.4, command);
    const { ann, ball } = game;
    expect(ann.ball).toBe(ball.id);
    const ahead = (ball.position.x - ann.position.x) * command.move.x + (ball.position.z - ann.position.z) * command.move.z;
    expect(ahead).toBeGreaterThan(0.3);
    expect(ahead).toBeLessThan(1);
  }
});
