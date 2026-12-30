import { rivalsOf } from '../../content/lookup.ts';
import type { CastMember } from '../../presentation/showcase.ts';
import { herTeam, type KeptChoice, keptChoice, matesOf, playersOf, whoSheIs } from '../arcade/choice.ts';

/** Who poses where on the title screen: hers on the left and another team on the right, the nearest first. `who` counts from the star of the team. */
const PLACES: Readonly<Record<'hers' | 'theirs', readonly (Omit<CastMember, 'character'> & { who: number })[]>> = {
  hers: [
    { who: 0, clip: 'footOnBall', trick: 'juggle', at: { x: -1.38, z: 5.7 }, turn: 0.3 },
    { who: 1, clip: 'stretch', trick: 'ready', at: { x: -3.4, z: 3.3 }, turn: 0.45, face: 'determined' },
    { who: 2, clip: 'armsFolded', trick: 'cheer', at: { x: -2.3, z: -0.2 }, turn: 0.2 },
  ],
  theirs: [
    { who: 0, clip: 'crouch', trick: 'ready', at: { x: 1.42, z: 5.85 }, turn: -0.42 },
    { who: 1, clip: 'bounce', at: { x: 3.5, z: 3.3 }, turn: -0.35, face: 'determined' },
    { who: 3, clip: 'armsFolded', at: { x: 2.55, z: 2.6 }, turn: -0.3, face: 'determined' },
  ],
};

/** The title's players. Somebody who has been deleted simply is not there. Whoever she chose to be stands in front. */
export function titleCast(kept: KeptChoice = keptChoice): CastMember[] {
  const mine = whoSheIs(kept);
  const [rival] = rivalsOf(herTeam(kept));
  const teams = { hers: mine ? [mine, ...matesOf(mine).filter(({ role }) => role === 'player')] : [], theirs: rival === undefined ? [] : playersOf(rival) };
  return (['hers', 'theirs'] as const).flatMap((side) => PLACES[side].flatMap(({ who, ...place }) => {
    const character = teams[side][who];
    return character ? [{ character, ...place }] : [];
  }));
}
