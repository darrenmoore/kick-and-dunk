// Tells what happened in a match that somebody played, from temp/games/:
//   node scripts/game.mjs             the last one that is longer than a glimpse
//   node scripts/game.mjs 12          the one that says "Game 12" on the pause card and at the end
//   node scripts/game.mjs 12 --at=1:23   ten seconds round a moment, twice a second, with every press
// Times count from the start of the match. Places are as on the screen: up is away from the camera.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { register } from 'tsx/esm/api';

register();
const { isSavedGame, summaryOf } = await import('../src/game/saved/saved_game.ts');
const { storyOf, timeOf } = await import('../src/game/saved/story.ts');
const { clockTime, closeUp, entryWords, namesOf, scoreWords, shotWords } = await import('../src/game/saved/words.ts');
const { settingsSince } = await import('../src/game/saved/settings_kept.ts');

/** Shorter than this, somebody only had a look, and it is not what they mean by their last game. */
const GLIMPSE_SECONDS = 20;

const folder = resolve(import.meta.dirname, '..', process.env.GAMES_DIR ?? 'temp/games');
const words = process.argv.slice(2);
const at = words.find((word) => word.startsWith('--at='))?.slice(5);

function stop(message) {
  console.error(message);
  process.exit(1);
}

// Somebody who reads only the beginning, with `| head`, closes the other end.
process.stdout.on('error', () => process.exit(0));

function gamesThere() {
  try {
    return readdirSync(folder).flatMap((file) => /^game-(\d+)\.json$/.exec(file)?.[1] ?? []).map(Number).sort((one, two) => one - two);
  } catch {
    return [];
  }
}

function read(number) {
  try {
    const game = JSON.parse(readFileSync(resolve(folder, `game-${number}.json`), 'utf8'));
    return isSavedGame(game) ? game : undefined;
  } catch {
    // Such as an empty file, from when the computer went off in the middle of writing it.
    return undefined;
  }
}

/** The newest one that was really played, or else the newest that can be read. */
function lastGame() {
  const passed = [];
  let glimpse;
  for (const number of there.toReversed()) {
    const game = read(number);
    const seconds = game && summaryOf(game).seconds;
    if (game && seconds >= GLIMPSE_SECONDS) {
      if (passed.length) console.log(`${passed.join('\n')}\nSo this is game ${number}.\n`);
      return game;
    }
    if (game) glimpse ??= game;
    passed.push(game ? `Game ${number} is only ${seconds} ${seconds === 1 ? 'second' : 'seconds'} long.` : `Game ${number} cannot be read.`);
  }
  return glimpse ?? stop('None of the games there can be read.');
}

const there = gamesThere();
const wanted = words.find((word) => !word.startsWith('--'));
if (!there.length) stop(`No games are kept in ${folder} yet. Matches are kept while the server runs.`);
if (wanted !== undefined && !there.includes(Number(wanted))) stop(`There is no game ${wanted}. There are ${there[0]} to ${there.at(-1)}.`);
const game = wanted === undefined ? lastGame() : read(Number(wanted)) ?? stop(`Game ${wanted} cannot be read.`);

const { number, start: { at: date, mode, recipe, cast, stepsPerSecond, settings }, parts } = game;
const { setup, people, computer } = recipe;
const story = storyOf(game);
const { playback, entries, totals } = story;
const name = namesOf(cast);
const time = (step) => timeOf(playback, step);
const indent = (lines) => lines.map((line) => `         ${line}`).join('\n');
const list = (counts) => Object.entries(counts).map(([what, count]) => `${what} ${count}`).join(', ');

const first = parts[0]?.from ?? 1;
console.log(`Game ${number}, ${mode}, played ${new Date(date).toLocaleString('en-GB')}`);
console.log(`${clockTime((playback.last - first + 1) / stepsPerSecond)} long${first > 1 ? `, from ${time(first)}: of practice only the end is kept` : ''}. Arena: ${setup.arena.name}. ${computer ? `The computer is ${computer.difficulty}${computer.style ? `, and plays like ${computer.style}` : ''}. ` : ''}Seed ${setup.seed}`);
for (const team of new Set(setup.players.map((player) => player.team))) {
  const ends = (setup.attacks[team] ?? []).join(' and ');
  console.log(`  ${team}, scoring on the ${ends}: ${setup.players.filter((player) => player.team === team).map(({ id, role }) => `${name(id)}${role === 'keeper' ? ' (keeper)' : ''}${people.includes(id) ? ' (a person)' : ''}`).join(', ')}`);
}
const over = entries.find(({ kind }) => kind === 'over');
console.log(`Score: ${scoreWords(parts.at(-1)?.score ?? {})}${over ? '' : mode === 'practice' ? '' : '. Stopped before the end'}`);
// Nothing on the screen gives this away, so it is only said here and with ?debug.
if (setup.assist) {
  const { help, sharper, fixed } = setup.assist;
  const changes = playback.events.filter(({ type }) => type === 'assist');
  const amount = (value) => value.toFixed(2);
  console.log(`Quiet help, from 0 to 1: ${Object.entries(help).map(([id, value]) => `${name(id)} began with ${amount(value)}`).join(', ')}, and the others were sharper by ${amount(sharper)}${fixed ? '. It stayed that way, because the address said so' : changes.length ? '' : '. It never changed'}`);
  if (changes.length) console.log(`  ${changes.map((event) => `${time(event.step)} ${people.length > 1 ? `${name(event.player)} ` : ''}${amount(event.help)}${event.sharper ? ` and ${amount(event.sharper)}` : ''}`).join(', ')}`);
}
const since = settingsSince(settings);
const said = (value) => {
  const text = value === undefined ? 'not there' : JSON.stringify(value);
  return text.length > 90 ? `${text.slice(0, 90)}...` : text;
};
if (since.length) console.log(`Played with other settings than now:\n${since.map(({ path, then, now }) => `  ${path} ${said(then)}, now ${said(now)}`).join('\n')}`);
for (const { step, path, value } of parts.flatMap(({ changes = [] }) => changes)) console.log(`  ${time(step)}  ${path} was set to ${JSON.stringify(value)} in the tuning panel`);

if (at !== undefined) {
  const [minutes, seconds] = at.includes(':') ? at.split(':') : [0, at];
  const step = Math.round((Number(minutes) * 60 + Number(seconds)) * stepsPerSecond);
  if (!Number.isFinite(step)) stop(`--at= wants minutes and seconds, such as --at=1:23, not "${at}"`);
  if (step > playback.last + stepsPerSecond || step < first - stepsPerSecond) stop(`Game ${number} goes from ${time(first)} to ${time(playback.last)}.`);
  console.log(`\nRound ${time(step)}. Places in metres from the middle: to the right, then down the screen. The goals are at ${(setup.arena.pitch.length / 2).toFixed(1)}\n`);
  console.log(closeUp(story, people, step, name).join('\n'));
} else {
  console.log('\nWhat happened');
  for (const entry of entries) {
    const { clock } = playback.stateAt(entry.step - 1);
    const shown = clock && clock.phase === 'play' ? `  [${clockTime(Math.ceil(clock.seconds))} on the clock]` : '';
    console.log(`  ${time(entry.step).padStart(5)}  ${entryWords(entry, name)}${shown}`);
    if (entry.shot) console.log(indent(shotWords(entry.shot, name).map((line, i) => (i === 0 && time(entry.shot.step) !== time(entry.step) ? `${line}, at ${time(entry.shot.step)}` : line))));
  }

  console.log('\nEverybody');
  for (const { player, team, isPerson, goals, hoops, points, saves, shots, passes, charges, nobodyThere, lost, pressed, habits } of totals) {
    console.log(`  ${name(player)} (${team}${isPerson ? ', a person' : ''}): ${points} points, goals ${goals}, hoops ${hoops}, saves ${saves}, passes ${passes}`);
    const wentIn = (tallies) => Object.entries(tallies).map(([what, { taken, scored }]) => `${what} ${scored} of ${taken}`).join(', ');
    if (Object.keys(shots).length) console.log(`    Shots that went in, by place: ${wentIn(shots)}`);
    if (Object.keys(charges).length) console.log(`    Kicks that went in, by charge: ${wentIn(charges)}`);
    if (nobodyThere) console.log(`    Pressed pass with nobody there: ${nobodyThere}`);
    if (Object.keys(lost).length) console.log(`    Lost the ball: ${list(lost)}`);
    if (pressed) console.log(`    Pressed: ${list(pressed) || 'nothing'}`);
    for (const { way, times, powerful } of habits) console.log(`    ${times} of ${goals + hoops} scores: ${way}${powerful ? `, ${powerful} of them charged 70% or more` : ''}`);
  }

  const { replay } = await import('../src/game/saved/replay.ts');
  const played = replay(game);
  console.log(`\n${{
    same: `${since.length ? 'With the settings of that time' : 'Played again'}, everything still happens as it did, so this match can be used to try a change.`,
    'no-beginning': 'It cannot be played again, because only the end of it was kept. All of the above is from what was written down.',
    different: `Played again, it goes differently from ${time(played.step ?? 0)}, so the game has changed since. All of the above is from what was written down.\n  (${played.why})`,
  }[played.result]}`);
  if (since.length && played.result === 'same') {
    const today = replay(game, { settings: 'now' });
    console.log(today.result === 'same' ? 'With the settings of now, it comes out the same as well.'
      : `With the settings of now, it goes differently from ${time(today.step ?? 0)}. After that, what was pressed no longer fits what happens.`);
  }
  console.log(`To watch it: http://localhost:5280/tools/games/?game=${number}`);
}
