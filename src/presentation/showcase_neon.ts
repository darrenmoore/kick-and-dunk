import { Color, Mesh, Vector3 } from 'three';
import type { Arena } from '../content/arena.ts';
import { cfg } from '../content/config.ts';
import { POST } from './arena/goals.ts';
import { neon, neonMaterial, solid, Strips } from './arena/strips.ts';

const X = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);

/** Both goals lit up along their posts and bars, in their team's colour. Made to be seen from in front, down low. */
export function createNeonGoals({ pitch, goal, colors }: Arena): Mesh {
  const { glow, strength } = cfg('showcase.neon');
  const strips = new Strips();
  const line = (from: Vector3, to: Vector3, across: Vector3, team: string) => {
    const steps = (color: Color) => [from, to].map((at) => ({ at, across, color }));
    const ink = new Color(team);
    strips.add(steps(ink), neon(POST * 2, glow, strength));
    strips.add(steps(ink.clone().lerp(new Color('#ffffff'), 0.7)), solid(POST));
  };
  const top = goal.height + POST;
  // Clear of the posts themselves, or the two flicker into each other.
  const clear = POST * 1.1;
  for (const [side, team] of [[-1, colors.left], [1, colors.right]] as const) {
    const x = (side * pitch.length) / 2;
    for (const z of [-goal.width / 2 - POST, goal.width / 2 + POST]) {
      line(new Vector3(x, 0, z + clear), new Vector3(x, top + POST, z + clear), X, team);
    }
    const bar = x - side * clear;
    line(new Vector3(bar, top, -goal.width / 2 - POST), new Vector3(bar, top, goal.width / 2 + POST), UP, team);
  }
  return new Mesh(strips.build(), neonMaterial());
}
