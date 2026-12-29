/**
 * A team's animal, as the inside of an SVG 100 by 100 with 0,0 in the middle. One file each in badges/, named
 * as in a team's `badge` in teams.json. Classes a, b and c are the team's colour, lighter and darker; d is ink. `mirrored.ts` helps to draw one.
 */
export type Badge = string;

const files = import.meta.glob<Badge>('../badges/*.ts', { eager: true, import: 'default' });

/** An unknown name is a mistake in teams.json, so it says so. */
export function badge(name: string): Badge {
  const found = files[`../badges/${name}.ts`];
  if (found === undefined) throw new Error(`Unknown badge "${name}"`);
  return found;
}
