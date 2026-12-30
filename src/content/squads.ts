import type { Player } from './character.ts';
import { savedCharacters } from './character_files.ts';
import { team } from './lookup.ts';

/** Everybody who is saved for a team. A team that somebody made has the players of another one, in its own shirts. */
export function peopleOf(of: string): Player[] {
  const { mates = of } = team(of);
  return savedCharacters().filter((each) => each.team === mates).map((each) => (mates === of ? each : { ...each, team: of }));
}
