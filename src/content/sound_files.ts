import { parseFiles } from './parse_files.ts';
import { parseSound, type Sound } from './sound.ts';

// Bundled so the game plays without the server. Tools load through the server instead (client.ts).
const files = import.meta.glob('../../content/audio/*.json', { eager: true, import: 'default' });

export const savedSounds = (): Sound[] => parseFiles(files, parseSound);
