// How long the ball was in the hands in matches that somebody played, and what became of what keepers gave out, from temp/games/:
//   node scripts/hands.mjs            all of them that lasted a minute or more
//   node scripts/hands.mjs 28 29      those games
// For matches without a screen, scripts/matches.mjs says the same.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { register } from 'tsx/esm/api';

register();
const { isSavedGame } = await import('../src/game/saved/saved_game.ts');
const { createPlayback } = await import('../src/game/saved/playback.ts');
const { createHands, handsWords } = await import('../tests/simulation/hands.ts');

const folder = resolve(import.meta.dirname, '..', process.env.GAMES_DIR ?? 'temp/games');
const asked = process.argv.slice(2).map(Number);
const numbers = asked.length ? asked : readdirSync(folder).flatMap((name) => Number(/^game-(\d+)\.json$/.exec(name)?.[1] ?? 0) || []).sort((one, two) => one - two);
/** A saved game knows where everything was ten times a second. */
const EVERY = 6;
const LEAST_STEPS = 60 * 60;

const tallies = [];
for (const number of numbers) {
  let game;
  try {
    game = JSON.parse(readFileSync(resolve(folder, `game-${number}.json`), 'utf8'));
  } catch {
    game = undefined;
  }
  if (!isSavedGame(game)) {
    console.log(`Game ${number} cannot be read.`);
    continue;
  }
  const play = createPlayback(game);
  if (!asked.length && play.last - play.first < LEAST_STEPS) continue;
  const hands = createHands(play.stateAt(play.first));
  for (let step = play.first; step <= play.last; step += EVERY) {
    hands.step(play.stateAt(step), play.events.filter((event) => event.step > step - EVERY && event.step <= step), EVERY / 60);
  }
  tallies.push(hands.tally);
  console.log(`Game ${number}: ${handsWords([hands.tally])}`);
}
if (tallies.length > 1) console.log(`\nAll ${tallies.length}: ${handsWords(tallies)}`);
