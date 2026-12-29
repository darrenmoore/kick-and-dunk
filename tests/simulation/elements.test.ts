import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { pieces } from '../../src/presentation/arena/registry.ts';
import { elementRules } from '../../src/simulation/elements/index.ts';
import { launch, only, plainArena, practice, put, types } from './practice.ts';

const withPiece = (piece: string, place: { x: number; z: number; turn?: number }) =>
  practice({ arena: plainArena({ elements: [{ piece, settings: {}, places: [{ y: 0, turn: 0, size: 1, ...place }] }] }) });

it('every element that is drawn has rules, and the other way round', () => {
  expect(Object.keys(elementRules).sort()).toEqual(Object.keys(pieces.elements).sort());
});

it('one that is switched off does nothing', () => {
  const game = practice({
    arena: plainArena({ elements: [{ piece: 'barrier', settings: {}, places: [{ x: 3, y: 0, z: 0, turn: 90, size: 1 }], hidden: true }] }),
  });
  launch(game, { x: 1, y: 0.18, z: 0 }, { x: 8, y: 0, z: 0 });
  game.play(0.5);
  expect(game.ball.position.x).toBeGreaterThan(4);
});

describe('a boost pad', () => {
  it('speeds a ball up once, the way its arrows point', () => {
    const game = withPiece('boost-pad', { x: 0, z: 0, turn: 90 });
    launch(game, { x: 0, y: 0.18, z: 2 }, { x: 0, y: 0, z: -5 });
    put(game, -6, 3, 'left');
    const events = game.play(0.6);
    expect(only(events, 'element')).toMatchObject([{ piece: 'boost-pad' }]);
    expect(game.ball.velocity.z).toBeLessThan(-5 - cfg('game.elements.boostPad.ball') / 2);
  });

  it('ignores a ball flying over it', () => {
    const game = withPiece('boost-pad', { x: 0, z: 0 });
    launch(game, { x: -2, y: 1, z: 0 }, { x: 10, y: 3, z: 0 });
    expect(types(game.play(0.3))).not.toContain('element');
  });

  it('speeds her up for a moment', () => {
    const game = withPiece('boost-pad', { x: 0, z: 2 });
    put(game, -2, 2, 'right');
    const right = { move: { x: 1, z: 0 } };
    game.play(0.3, right);
    expect(game.ann.velocity.x).toBeGreaterThan(cfg('game.player.runSpeed') + 2);
    game.play(1, right);
    expect(game.ann.velocity.x).toBeLessThan(cfg('game.player.runSpeed') + 0.5);
  });
});

describe('a barrier', () => {
  it('stops the ball and her, whichever way it is turned', () => {
    const game = withPiece('barrier', { x: 3, z: 0, turn: 90 });
    launch(game, { x: 1, y: 0.18, z: 0.5 }, { x: 15, y: 0, z: 0 });
    game.play(0.3);
    expect(game.ball.velocity.x).toBeLessThan(0);
    put(game, 1, 0, 'right');
    game.play(1, { move: { x: 1, z: 0 } });
    expect(game.ann.position.x).toBeLessThan(3 - 0.18 - cfg('game.player.radius') + 0.01);
  });

  it('can be jumped over', () => {
    const game = withPiece('barrier', { x: 3, z: 0, turn: 90 });
    launch(game, { x: -5, y: 0.18, z: -3 }, { x: 0, y: 0, z: 0 });
    put(game, 0.5, 0, 'right');
    const right = { move: { x: 1, z: 0 } };
    game.play(0.2, right);
    game.play(0.8, { ...right, pass: true });
    expect(game.ann.position.x).toBeGreaterThan(4);
  });

  it('can be stood on', () => {
    const game = withPiece('barrier', { x: 3, z: 0 });
    launch(game, { x: -5, y: 0.18, z: -3 }, { x: 0, y: 0, z: 0 });
    put(game, 3, 0, 'right');
    game.ann.position.y = 1.5;
    game.tap('pass');
    game.play(1.5);
    expect(game.ann.position.y).toBeCloseTo(0.72);
    expect(types(game.tap('pass'))).toContain('jump');
  });
});
