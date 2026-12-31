// Checks a change: the types, the unit tests that reach the changed files, and the one browser test that says most about them.
//
//   npm run check src/game/menus/wipe.css src/game/hud/hud.ts    the files you changed, or their folders
//   npm run check -- --dry src/game/hud/hud.ts                   only says what it would run
//   npm run check -- --all                                       everything: once, at the end of a pack of work
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { isAbsolute, join, relative, resolve } from 'node:path';

/** Reaches so much that no few browser tests are enough. */
const EVERYTHING = 'everything';
/** Then only this is run now, to see that the game still starts and can be played. */
const FIRST_LOOK = ['play'];

/**
 * The one browser test that says most about a file: `spec`, or `spec: how its name begins or goes on`. The longest beginning that fits counts.
 * Empty: none, the rest of the check is enough. Keep it to one short test in each line, or a small change takes minutes again: all the others run
 * at the end of a pack, with --all.
 */
const REACHES = {
  'src/core/': EVERYTHING,
  'src/content/': EVERYTHING,
  'src/simulation/': ['play'],
  'src/simulation/ai/': ['match: while it is paused'],
  'src/simulation/moves/': ['moves-tool: a move is done'],

  'src/game/': EVERYTHING,
  'src/game/camera_crew': ['camera: a look round the arena'],
  'src/game/countdown.ts': ['match-start: nothing begins until'],
  'src/game/match_sounds.ts': ['sound: a pause is silent'],
  'src/game/match_start.ts': ['match-start: nothing begins until'],
  'src/game/play.ts': ['match: while it is paused'],
  'src/game/settings.ts': ['settings: a volume and the picture'],
  'src/game/sound.ts': ['sound: a pause is silent'],
  'src/game/stadium.ts': ['sound: a pause is silent'],
  'src/game/arcade/': ['arcade: Surprise me changes'],
  'src/game/assist/': ['match: while it is paused'],
  'src/game/campaign/': ['campaign: Next after a lesson'],
  'src/game/ending/': ['match: a match ends, Again'],
  'src/game/excitement/': ['match: while it is paused'],
  'src/game/hud/': ['match: the Hype bar, the hints'],
  'src/game/input/': ['controls: a changed key is remembered'],
  'src/game/menus/': ['buttons: the title, Settings and a pause'],
  'src/game/menus/settings/': ['settings: a volume and the picture'],
  'src/game/my_player/': ['my-player: she dresses her player up'],
  'src/game/profiles/': ['buttons: a new team and dressing up'],
  'src/game/replay/': ['replay: a great goal is seen again'],
  'src/game/saved/': ['games-tool: a match that was played is kept'],
  'src/game/training/': ['practice: before the first match'],
  'src/game/tuning/': ['controls: a changed key is remembered'],

  'src/presentation/': ['play'],
  'src/presentation/animation/': ['library-tool: every animation plays'],
  'src/presentation/audio/': ['sound: a pause is silent'],
  'src/presentation/badges/': ['arcade: Surprise me changes'],
  'src/presentation/camera/': ['camera: she changes the view'],
  'src/presentation/characters/': ['character-tool: a new player is still there'],
  'src/presentation/effects/': ['library-tool: everything under'],
  'src/presentation/graphics/': ['match: the Hype bar, the hints'],
  'src/presentation/library/': ['library-tool: everything under'],

  'content/': ['play'],
  'content/audio/': ['sound: a pause is silent'],
  'content/moves/': ['moves-tool: a move is done'],
  'content/tour/': ['campaign: Next after a lesson'],
  'content/voices/': ['voices-tool'],
  'assets/': ['play'],
  'assets/audio/': ['sound: a pause is silent'],

  'tools/arena/': ['arena-tool'],
  'tools/audio/': ['audio-tool'],
  'tools/character/': ['character-tool'],
  'tools/games/': ['games-tool: a match that was played is kept'],
  'tools/library/': ['library-tool: everything under'],
  'tools/moves/': ['moves-tool'],
  'tools/pieces/': ['library-tool: everything under Menus'],
  'tools/shared/': ['character-tool'],
  'tools/video/': [],
  'tools/voices/': ['voices-tool'],
  'server/': ['character-tool', 'games-tool: closing the page'],
  'server/voices.ts': ['voices-tool'],

  // A browser test reaches itself, below.
  'tests/e2e/': EVERYTHING,
  'tests/fixtures/': ['character-tool'],
  'tests/unit/': [],
  'tests/simulation/': [],

  'scripts/': [],
  'scripts/game.mjs': ['games-tool: a match that was played is kept'],
  'scripts/press-to-start.mjs': ['match: while it is paused'],
  'scripts/graphics-card.mjs': EVERYTHING,
  'playwright.config.ts': EVERYTHING,
  'vite.config.ts': EVERYTHING,
  'index.html': EVERYTHING,
  'package.json': EVERYTHING,
  'package-lock.json': EVERYTHING,
  'tsconfig.json': [],

  'docs/': [], '.agents/': [], '.claude/': [], 'assets/CREDITS.md': [],
  'AGENTS.md': [], 'CLAUDE.md': [], 'README.md': [], LICENSE: [], '.gitignore': [], '.gitattributes': [], '.nvmrc': [],
};

/** Unit tests that open these files themselves, so that Vitest does not see that they belong together. */
const READ_BY = {
  'src/simulation/': ['tests/unit/trig.test.ts', 'tests/simulation/excitement.test.ts', 'tests/simulation/saved-games.test.ts'],
  'content/moves/': ['tests/unit/moves.test.ts'],
  'assets/': ['tests/unit/sound.test.ts'],
  'src/game/saved/': ['tests/simulation/game-script.test.ts'],
  'scripts/game.mjs': ['tests/simulation/game-script.test.ts'],
};

// Vitest finds no tests at all when the letter of the drive is a small one.
const root = resolve(import.meta.dirname, '..').replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const words = process.argv.slice(2);
/** `npm run check --all`, without the extra `--`, keeps the word for npm itself, and PowerShell swallows that `--`. Npm still says it here. */
const isOn = (name) => words.includes(`--${name}`) || process.env[`npm_config_${name}`] === 'true';
const [all, dry] = [isOn('all'), isOn('dry')];

const seconds = (from) => `${((performance.now() - from) / 1000).toFixed(1)} s`;
function giveUp(why) {
  console.error(`\nNOT CHECKED: ${why}`);
  process.exit(1);
}

/** As git writes it. A folder is all that is in it. */
function filesOf(word) {
  const path = resolve(root, word);
  const name = relative(root, path).replaceAll('\\', '/');
  if (name.startsWith('..') || isAbsolute(name)) giveUp(`${word} is not in this project.`);
  if (!existsSync(path) || !statSync(path).isDirectory()) return [name];
  return readdirSync(path, { recursive: true, withFileTypes: true }).filter((each) => each.isFile())
    .map((each) => relative(root, join(each.parentPath, each.name)).replaceAll('\\', '/'));
}
function reachedBy(file) {
  const own = /^tests\/e2e\/(.+)\.spec\.ts$/.exec(file)?.[1];
  if (own) return existsSync(join(root, file)) ? [own] : [];
  const row = Object.keys(REACHES).filter((start) => file.startsWith(start)).sort((a, b) => b.length - a.length)[0];
  return row === undefined ? undefined : REACHES[row];
}

const strange = words.filter((word) => word.startsWith('-') && !['--all', '--dry'].includes(word));
if (strange.length) giveUp(`${strange.join(' ')} means nothing here. There are --all and --dry.`);
const files = [...new Set(words.filter((word) => !word.startsWith('-')).flatMap(filesOf))];
if (!files.length && !all) giveUp('say which files you changed, such as  npm run check src/game/hud/hud.ts  or --all for everything.');

const unknown = files.filter((file) => reachedBy(file) === undefined);
if (unknown.length) giveUp(`nobody has said which browser tests these reach. Add a line to REACHES in scripts/check.mjs.\n  ${unknown.join('\n  ')}`);
const gone = files.filter((file) => !existsSync(join(root, file)));
const wide = all ? [] : files.filter((file) => reachedBy(file) === EVERYTHING);
const readers = Object.entries(READ_BY).flatMap(([start, tests]) => (files.some((file) => file.startsWith(start)) ? tests : []));
const specs = [...new Set([...files.flatMap((file) => (reachedBy(file) === EVERYTHING ? [] : reachedBy(file))), ...(wide.length ? FIRST_LOOK : [])])].sort();
const parts = (test) => {
  const [spec, name = ''] = test.split(/: (.*)/);
  return { spec, name };
};
/** A test that was renamed would otherwise be left out without a word. */
const lost = Object.values(REACHES).filter((row) => row !== EVERYTHING).flat().concat(FIRST_LOOK).filter((test) => {
  const { spec, name } = parts(test);
  const path = join(root, `tests/e2e/${spec}.spec.ts`);
  return !existsSync(path) || !readFileSync(path, 'utf8').includes(name);
});
if (lost.length) giveUp(`REACHES in scripts/check.mjs names browser tests that are not there: ${[...new Set(lost)].join(', ')}`);
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const chosen = specs.map((test) => {
  const { spec, name } = parts(test);
  return `${literal(`${spec}.spec.ts`)}.*${literal(name)}`;
}).map((one) => `(^|[\\s/\\\\])${one}`).join('|');

const node = (script, ...rest) => [join(root, 'node_modules', script), ...rest];
const types = { name: 'types', run: node('typescript/bin/tsc') };
const unit = { name: 'unit tests', run: node('vitest/vitest.mjs', ...(all ? ['run'] : ['related', '--run', ...new Set([...files.filter((file) => !gone.includes(file)), ...readers])])) };
const browser = { name: 'browser tests', isShown: true, run: node('@playwright/test/cli.js', 'test', '--reporter=list', ...(all ? [] : [`--grep=${chosen}`])) };
const hasUnit = all || files.length > gone.length || readers.length > 0;
const hasBrowser = all || specs.length > 0;

console.log(all ? 'Everything there is.' : `${files.length} changed: ${files.length > 8 ? `${files.slice(0, 8).join(', ')} and more` : files.join(', ')}`);
if (gone.length) console.log(`Not there: ${gone.join(', ')}. Deleted, or mistyped? Unit tests cannot be found for these.`);
console.log(`  types          all of them\n  unit tests     ${all ? 'all of them' : hasUnit ? 'whatever uses those files' : 'none'}\n  browser tests  ${all ? 'all of them' : specs.join(', ') || 'none'}`);
const later = wide.length ? `${wide.slice(0, 3).join(', ')}${wide.length > 3 ? ' and more' : ''} can reach every browser test, and only a few of them are in this.\nRun  npm run check -- --all  once, when the whole pack of work is done. Before that, name the tests you are unsure of: npx playwright test <word>` : '';
if (dry) {
  if (later) console.log(`\n${later}`);
  process.exit(0);
}

/** Two test runs at once spoil each other, and the settings of Playwright already empty the shared folders before it notices. */
const isTaken = (port) => new Promise((done) => {
  const socket = connect({ port, host: 'localhost' }, () => {
    socket.destroy();
    done(true);
  });
  socket.on('error', () => done(false));
});
if (hasBrowser) for (const port of [5290, 3290]) if (await isTaken(port)) giveUp(`browser tests are running already: something listens on ${port}. Wait for it, or look for one that was left behind.`);

/**
 * Stops whatever is still running once this script has gone, also when somebody stopped it so hard that it could not do that itself: then its
 * end of the pipe closes all the same. A window of its own, or Ctrl+C would reach it too.
 */
const guard = spawn(process.execPath, ['-e', `
  const { spawnSync } = require('node:child_process');
  const running = new Set();
  let text = '';
  process.stdin.on('data', (data) => {
    const lines = (text += data).split('\\n');
    text = lines.pop();
    for (const line of lines) line[0] === '+' ? running.add(line.slice(1)) : running.delete(line.slice(1));
  });
  process.stdin.on('end', () => {
    for (const id of running) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', id, '/t', '/f'], { windowsHide: true });
      else try { process.kill(-id, 'SIGKILL'); } catch {}
    }
  });`], { stdio: ['pipe', 'ignore', 'ignore'], detached: true, windowsHide: true });

const NOISE = /^\[WebServer\]|^npm warn|NO_COLOR|--trace-warnings/;
const bare = (text) => text.replace(/\x1b\[[\d;]*m/g, '');

/** Answers whether it went well. What it says is only shown when it did not, or it was long and somebody is waiting. */
function runPart({ name, run, isShown = false }) {
  const from = performance.now();
  const child = spawn(process.execPath, run, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
  guard.stdin.write(`+${child.pid}\n`);
  const said = [];
  for (const stream of [child.stdout, child.stderr]) {
    let rest = '';
    stream.setEncoding('utf8').on('data', (data) => {
      const lines = (rest + data).split(/\r?\n/);
      rest = lines.pop() ?? '';
      for (const line of lines.filter((each) => !NOISE.test(bare(each)))) isShown ? console.log(line) : said.push(line);
    }).on('end', () => rest && !NOISE.test(bare(rest)) && (isShown ? console.log(rest) : said.push(rest)));
  }
  return new Promise((done) => child.on('close', (code) => {
    guard.stdin.write(`-${child.pid}\n`);
    const isGood = code === 0;
    if (!isGood && said.length) console.log(`\n${said.join('\n')}`);
    const many = said.map(bare).find((line) => /^\s+Tests\s/.test(line))?.trim().replace(/\s+/g, ' ');
    console.log(`${isGood ? 'ok    ' : 'FAILED'}  ${name.padEnd(14)} ${seconds(from)}${many ? `  ${many}` : ''}`);
    done({ name, isGood });
  }));
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => {
  console.log('\nStopped, and with it everything it had started.');
  process.exit(130);
});

const from = performance.now();
// The types beside the unit tests cost nothing extra. Browser tests beside the unit tests do: both want the whole processor, and time out.
const results = await Promise.all([types, ...(hasUnit ? [unit] : [])].map(runPart));
if (hasBrowser) results.push(await runPart(browser));
guard.stdin.end();

const failed = results.filter(({ isGood }) => !isGood).map(({ name }) => name);
if (later) console.log(`\n${later}`);
console.log(failed.length ? `\nFAILED: ${failed.join(' and ')}, after ${seconds(from)}` : `\nALL GOOD${later ? ' SO FAR' : ''} in ${seconds(from)}`);
process.exitCode = failed.length ? 1 : 0;
