import { type Arena, parseArena } from './arena.ts';
import { parseFiles } from './parse_files.ts';

// Bundled so the game plays without the server. Tools load through the server instead (client.ts).
const files = import.meta.glob('../../content/arenas/*.json', { eager: true, import: 'default' });

export const savedArenas = (): Arena[] => parseFiles(files, parseArena);
