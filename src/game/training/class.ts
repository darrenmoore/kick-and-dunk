import type { Character } from '../../content/character.ts';
import { savedCharacters, savedCoach } from '../../content/character_files.ts';
import { cfg } from '../../content/config.ts';
import { rivalsOf, team } from '../../content/lookup.ts';
import { matesOf, whoSheIs } from '../arcade/choice.ts';

/** Who is on the pitch in a lesson, and who looks on. */
export interface Class { her: Character; them: Character; keeper: Character; mate: Character; coach: Character }

/** Whoever she is, somebody and the keeper of another team, a friend from her own, and the coach. A captain who teaches brings their own team. */
export function chooseClass(captain?: Character): Class {
  const all = savedCharacters();
  const her = whoSheIs();
  const theirs = captain?.team ?? (her && rivalsOf(her.team)[0]);
  const others = all.filter((each) => each.team === theirs && each.id !== captain?.id);
  const them = others.find(({ id }) => theirs && id === team(theirs).star) ?? others.find(({ role }) => role === 'player');
  const keeper = others.find(({ role }) => role === 'keeper');
  const mate = her && matesOf(her).find(({ role }) => role === 'player');
  const coach = captain ?? savedCoach(cfg('training.coach'));
  if (!her || !them || !keeper || !mate || !coach) throw new Error('A lesson needs her, a friend, two of another team, and a coach');
  return { her, them, keeper, mate, coach };
}
