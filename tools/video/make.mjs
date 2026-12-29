// npm run video -- <what>     See docs/game/marketing-video/README.md
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { CLIPS, GAME, MOMENTS, PORT, VIDEOS, WORK } from './places.mjs';

const HELP = `npm run video -- <what>
  copy                copy the game as it is now, for a new film. The moments of the last film go
  find [seconds]      copy the game as it is now, and play many matches to find good moments (60 seconds)
  search <scene> [seconds]   look for a whole stretch of play, as scenes.ts describes it, in thousands of matches
  best [move]         list the best of those: match, step, and what led up to it
  film [names]        film those clips, or all that are missing. A part of a name is enough
  cut [name]          put the film together, in ${VIDEOS}/<date and time>-<name>.mp4
  look [name]         the same, small and quick, in ${WORK}/quick.mp4
  tune <file>         the beat of a tune, and which of its bars are quiet or loud
  sheet <clip|file>   one picture of many small ones, in ${WORK}/sheet.jpg
Add --anyway to film while somebody is playing.`;
const [what, ...rest] = process.argv.slice(2);
const words = rest.filter((word) => !word.startsWith('--'));
const run = (command, args, options = {}) => execFileSync(command, args, { stdio: 'inherit', ...options });
const node = (...args) => run(process.execPath, args);

/** Filming takes most of the graphics card, and a match that is being played is saved every ten seconds. */
function leaveTheOwnerAlone() {
  const games = 'temp/games';
  if (rest.includes('--anyway') || !existsSync(games)) return;
  const newest = Math.max(0, ...readdirSync(games).map((file) => statSync(`${games}/${file}`).mtimeMs));
  const minutes = (Date.now() - newest) / 60_000;
  if (minutes < 4) throw new Error(`Somebody was playing ${Math.round(minutes * 60)} seconds ago, and this would make their game slow. Wait, or add --anyway`);
}

/** The pages and scripts of this tool are always the newest. The game stays as it was. */
const copyTool = () => cpSync('tools/video', `${GAME}/tools/video`, { recursive: true });

/** Two at once is as much as this computer likes. */
const playMatches = (settings) => Promise.all([0, 1].map((part) => new Promise((done, fail) => {
  // A small c: in the folder's name makes Vitest find no tests.
  const cwd = resolve(GAME).replace(/^[a-z]:/, (drive) => drive.toUpperCase());
  spawn(process.execPath, ['../../../node_modules/vitest/vitest.mjs', 'run', '--config', 'tools/video/vitest.config.ts'], {
    cwd, stdio: 'inherit', env: { ...process.env, PART: String(part), PARTS: '2', ...settings },
  }).on('close', (code) => (code ? fail(new Error('Looking went wrong')) : done()));
})));

function copyGame() {
  rmSync(GAME, { recursive: true, force: true });
  mkdirSync(MOMENTS, { recursive: true });
  for (const each of ['index.html', 'package.json', 'tsconfig.json', 'vite.config.ts', 'src', 'content', 'assets', 'tools', 'server', 'scripts', 'tests']) cpSync(each, `${GAME}/${each}`, { recursive: true });
}

/** The best stretches of play for one scene of scenes.ts, and what happens in each. */
async function search(scene, seconds = '60') {
  if (!existsSync(GAME)) copyGame();
  copyTool();
  for (const file of readdirSync(MOMENTS)) if (new RegExp(`^${scene}-\\d+\\.json$`).test(file)) rmSync(`${MOMENTS}/${file}`);
  await playMatches({ SCENE: scene, SECONDS: seconds });
  const all = readdirSync(MOMENTS).filter((file) => new RegExp(`^${scene}-\\d+\\.json$`).test(file)).map((file) => ({ file, ...JSON.parse(readFileSync(`${MOMENTS}/${file}`, 'utf8')) }));
  for (const { file, score, from, to, story } of all.sort((a, b) => b.score - a.score)) console.log(`\n${file.replace('.json', '')}  ${score.toFixed(1)}  steps ${from} to ${to}, ${((to - from) / 60).toFixed(1)} s\n  ${story}`);
}

async function find() {
  copyGame();
  await playMatches({ SECONDS: words[0] ?? '60' });
  console.log(`${readdirSync(MOMENTS).length} matches. Clips that were filmed before still show the game as it was then`);
}

async function film() {
  copyTool();
  mkdirSync(CLIPS, { recursive: true });
  const { shots } = await import('./shots.mjs');
  const { record } = await import('./recorder.mjs');
  const wanted = shots.filter(({ name }) => (words.length ? words.some((word) => name.includes(word)) : !existsSync(`${CLIPS}/${name}.${name === 'overlay' ? 'mov' : 'mp4'}`)));
  if (!wanted.length) return console.log(words.length ? 'No clip has such a name' : 'Everything is filmed. Name a clip to film it again');
  const server = spawn(process.execPath, ['../../../node_modules/vite/bin/vite.js'], { cwd: GAME, stdio: 'ignore', env: { ...process.env, APP_PORT: String(PORT), PORT: '3390' } });
  try {
    const origin = `http://localhost:${PORT}`;
    for (let tries = 0; !(await fetch(origin).then(({ ok }) => ok, () => false)); tries++) {
      if (tries > 60 || server.exitCode !== null) throw new Error(`The game would not start on port ${PORT}`);
      await new Promise((done) => setTimeout(done, 500));
    }
    await record(origin, wanted);
  } finally {
    server.kill();
  }
}

function sheet(of) {
  if (!of) throw new Error('Of which clip or file?');
  const file = existsSync(of) ? of : `${CLIPS}/${of}.mp4`;
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));
  const across = 8;
  const each = Math.max(0.25, seconds / 80);
  run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `fps=1/${each},scale=320:-1,tile=${across}x${Math.ceil(seconds / each / across)}`, '-frames:v', '1', `${WORK}/sheet.jpg`]);
  console.log(`${WORK}/sheet.jpg: a picture every ${each.toFixed(2)} s`);
}

try {
  if (what === 'find') { leaveTheOwnerAlone(); await find(); }
  else if (what === 'search') { leaveTheOwnerAlone(); await search(...words); }
  else if (what === 'copy') copyGame();
  else if (what === 'best') node('tools/video/best.mjs', ...words);
  else if (what === 'film') { leaveTheOwnerAlone(); await film(); }
  else if (what === 'cut') node('tools/video/edit.mjs', ...words);
  else if (what === 'look') node('tools/video/edit.mjs', '--quick', ...words);
  else if (what === 'tune') run('python', ['tools/video/beat.py', words[0]]);
  else if (what === 'sheet') sheet(words[0]);
  else console.log(HELP);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
