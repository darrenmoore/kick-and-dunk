import { type Character, parseCharacter } from './character.ts';
import { parseFiles } from './parse_files.ts';

// Bundled so the game plays without the server. Tools load through the server instead (client.ts).
const files = import.meta.glob('../../content/characters/*.json', { eager: true, import: 'default' });

export const savedCharacters = (): Character[] => parseFiles(files, parseCharacter);
