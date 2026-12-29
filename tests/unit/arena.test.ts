import { describe, expect, it } from 'vitest';
import { parseArena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { arenaShape, insideWalls } from '../../src/simulation/arena_shape.ts';

const saved = savedArenas();
const example = () => structuredClone(saved.find(({ id }) => id === cfg('arenas.default'))!);

describe('arena files', () => {
  it('keep every field when loaded', () => {
    expect(parseArena(JSON.parse(JSON.stringify(example())))).toEqual(example());
  });

  it('fill in the usual place and settings for a piece that leaves them out', () => {
    const { scenery } = parseArena({ ...example(), scenery: [{ piece: 'palm-tree', places: [{ x: 4 }] }, { piece: 'city' }] });

    expect(scenery).toEqual([
      { piece: 'palm-tree', settings: {}, places: [{ x: 4, y: 0, z: 0, turn: 0, size: 1 }] },
      { piece: 'city', settings: {}, places: [{ x: 0, y: 0, z: 0, turn: 0, size: 1 }] },
    ]);
  });

  it('remember where a piece stood while it is switched off', () => {
    const palms = { piece: 'palm-tree', settings: {}, places: [{ x: 4, y: 0, z: 0, turn: 0, size: 1 }], hidden: true };

    expect(parseArena({ ...example(), scenery: [palms] }).scenery).toEqual([palms]);
    expect(parseArena({ ...example(), scenery: [{ ...palms, hidden: false }] }).scenery[0]).not.toHaveProperty('hidden');
  });

  it('include the default arena', () => {
    expect(saved.map(({ id }) => id)).toContain(cfg('arenas.default'));
  });

  it.each([
    ['pitch length', { pitch: { length: 500, width: 11, corner: 1 } }],
    ['goal should be narrow enough', { goal: { width: 6, height: 2, depth: 1 }, pitch: { length: 18, width: 8, corner: 1.5 } }],
    ['hoop height should be above the goal', { hoop: { height: 2, radius: 0.5, reach: 1, turn: 0 }, goal: { width: 3, height: 2.5, depth: 1 } }],
    ['hoop reach', { hoop: { height: 3, radius: 0.8, reach: 0.6, turn: 0 } }],
    ['floor colours', { floor: { style: 'grass-stripes', colors: ['green'], grip: 1, bounce: 1 } }],
    ['scenery should be a list', { scenery: 'palm-tree' }],
    ['palm-tree x', { scenery: [{ piece: 'palm-tree', places: [{ x: 'left' }] }] }],
    ['palm-tree hidden', { scenery: [{ piece: 'palm-tree', hidden: 'yes' }] }],
    ['boost-pad power', { elements: [{ piece: 'boost-pad', settings: { power: null } }] }],
  ])('are refused, naming the problem: %s', (problem, change) => {
    expect(() => parseArena({ ...example(), ...change })).toThrow(problem);
  });
});

describe.each(saved.map((arena) => [arena.id, arena] as const))('the shape of %s', (_id, arena) => {
  const { walls, ends } = arenaShape(arena);

  it('is closed all the way round, so the ball cannot leave', () => {
    walls.forEach(({ b }, i) => {
      const next = walls[(i + 1) % walls.length]!;
      expect(Math.hypot(b.x - next.a.x, b.z - next.a.z)).toBeLessThan(1e-6);
    });
  });

  it('has the middle of the pitch on the left of every wall', () => {
    for (const { a, b } of walls) expect((b.x - a.x) * (0 - a.z) - (b.z - a.z) * (0 - a.x)).toBeGreaterThan(0);
  });

  it('is fair: turning it round by half gives the same goals and hoops', () => {
    const [left, right] = ends;
    expect(left.goal.x).toBeCloseTo(-right.goal.x);
    expect(left.hoop.x).toBeCloseTo(-right.hoop.x);
    expect({ ...left.goal, x: 0 }).toEqual({ ...right.goal, x: 0 });
    expect(left.hoop.y).toBe(right.hoop.y);
  });

  it('has each rim in front of its backboard, not through it', () => {
    for (const { hoop, board: { a, b } } of ends) {
      const inFront = ((b.x - a.x) * (hoop.z - a.z) - (b.z - a.z) * (hoop.x - a.x)) / Math.hypot(b.x - a.x, b.z - a.z);
      expect(inFront).toBeGreaterThan(hoop.radius);
    }
  });

  it('closes the goal over the bar and behind it, so a ball that is too high comes back', () => {
    for (const { goal, frame, above, net } of ends) {
      const [bar] = frame.filter(({ a, b }) => a.y === b.y);
      expect(bar!.a.y - bar!.radius).toBeCloseTo(goal.height);
      expect(above.bottom).toBe(bar!.a.y);
      expect(above.a).toMatchObject({ x: goal.x });
      expect(Math.abs(above.a.z)).toBe(goal.halfWidth);
      expect(above.b.z).toBe(-above.a.z);
      expect(net[0]).toEqual({ x: goal.x, y: above.bottom });
      expect(net.at(-1)!.y).toBe(0);
    }
  });

  it('knows what is inside it, goals included', () => {
    const { length, width } = arena.pitch;
    const { depth } = arena.goal;
    expect(insideWalls(walls, { x: 0, z: 0 })).toBe(true);
    expect(insideWalls(walls, { x: length / 2 + depth / 2, z: 0 })).toBe(true);
    expect(insideWalls(walls, { x: length / 2 + depth + 0.1, z: 0 })).toBe(false);
    expect(insideWalls(walls, { x: length / 2 + depth / 2, z: arena.goal.width / 2 + 0.1 })).toBe(false);
    expect(insideWalls(walls, { x: 0, z: width / 2 + 0.1 })).toBe(false);
  });

  it('keeps each goal mouth open', () => {
    const blocked = walls.filter(({ a, b }) =>
      Math.abs(a.x) === arena.pitch.length / 2 && a.x === b.x && Math.min(a.z, b.z) < 0 && Math.max(a.z, b.z) > 0);
    expect(blocked).toEqual([]);
  });
});
