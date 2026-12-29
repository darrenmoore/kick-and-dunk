// Copies .agents/skills (edit here; Codex reads it directly) to .claude/skills (never edit).
import { cp, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, '.agents/skills');
const target = resolve(root, '.claude/skills');

for (const entry of await readdir(source, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const [from, to] = [resolve(source, entry.name), resolve(target, entry.name)];
  await cp(from, to, { recursive: true });
  // Never the folder itself: on Windows, a program watching a folder that is deleted and made again can spin for ever.
  for (const file of await readdir(to, { recursive: true, withFileTypes: true })) {
    const old = resolve(file.parentPath, file.name);
    if (file.isFile() && !existsSync(old.replace(to, from))) await rm(old);
  }
  console.log(`synced ${entry.name}`);
}
