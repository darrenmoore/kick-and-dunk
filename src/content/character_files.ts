import { type Character, isPlayer, parseCharacter, type Player } from './character.ts';
import { parseFiles } from './parse_files.ts';

// Bundled so the game plays without the server. Tools load through the server instead (client.ts).
const files = import.meta.glob('../../content/characters/*.json', { eager: true, import: 'default' });

/** Everybody who can be in a team. A coach never is, so ask for one with `savedCoach()`. */
export const savedCharacters = (): Player[] => parseFiles(files, parseCharacter).filter(isPlayer);

/** The one with this id, or else any there is. */
export function savedCoach(id: string): Character | undefined {
  const coaches = parseFiles(files, parseCharacter).filter((each) => !isPlayer(each));
  return coaches.find((each) => each.id === id) ?? coaches[0];
}
