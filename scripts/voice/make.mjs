// Makes the voices of the stadium again from content/voices/, as /tools/voices/ does on Save.
//   node scripts/voice/make.mjs              all of them
//   node scripts/voice/make.mjs goal title   only these
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mix, ogg } from './engine.mjs';

const root = resolve(import.meta.dirname, '../..');
const read = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
const { versions } = read('content/config/voices.json');
const wanted = process.argv.slice(2);
const ids = wanted.length ? wanted : readdirSync(resolve(root, 'content/voices')).map((file) => file.replace('.json', ''));
for (const id of ids) {
  const voice = read(`content/voices/${id}.json`);
  const files = await Promise.all(Array.from({ length: versions }, async (_, i) => ogg(await mix(voice, i, versions))));
  files.forEach((file, i) => writeFileSync(resolve(root, `assets/audio/say-${id}-${i + 1}.ogg`), file));
  console.log(id, files.map((file) => `${Math.round(file.length / 1024)} KB`).join(', '));
}
