import { listGames, loadGame } from '../../src/game/saved/client.ts';
import type { GameSummary } from '../../src/game/saved/saved_game.ts';
import { type Entry, type Story, storyOf, timeOf } from '../../src/game/saved/story.ts';
import { clockTime, entryWords, namesOf, scoreWords } from '../../src/game/saved/words.ts';
import { byId, el } from '../shared/dom.ts';
import { createStage, type Stage } from './stage.ts';

const SLOW = 0.25;
const BACK_SECONDS = 10;
/** Before the shot, to see how it came about. */
const LEAD_SECONDS = 3;

const games = byId('games', HTMLElement);
const moments = byId('moments', HTMLElement);
const title = byId('title', HTMLElement);
const time = byId('time', HTMLInputElement);
const now = byId('now', HTMLElement);
const playButton = byId('play', HTMLButtonElement);
const slowButton = byId('slow', HTMLButtonElement);
const notice = byId('notice', HTMLElement);
const controls = document.querySelector<HTMLElement>('.playing');

let story: Story | undefined;
let stage: Stage | undefined;
/** Which step is on show. It falls between two while playing. */
let step = 0;
let playing = false;
let slow = false;
/** Goes up with each game that is asked for, so that a slow one never comes over a later one. */
let asked = 0;

function say(text: string) {
  notice.hidden = !text;
  notice.replaceChildren(el('p', {}, text));
}

function setPlaying(on: boolean) {
  playing = on;
  playButton.textContent = on ? 'Pause' : 'Play';
  playButton.ariaPressed = String(on);
}

function goTo(wanted: number) {
  if (!story) return;
  const { first, last } = story.playback;
  step = Math.max(first, Math.min(last, wanted));
  showTime();
}

let written = '';
function showTime() {
  if (!story) return;
  const { playback } = story;
  time.value = String(Math.floor(step));
  const text = `${timeOf(playback, step)} of ${timeOf(playback, playback.last)}   ${scoreWords(playback.stateAt(Math.floor(step)).score)}`;
  // Written again only when it differs, or a frame would cost the browser more than it has to.
  if (text !== written) now.textContent = time.ariaValueText = written = text;
}

function onFrame(seconds: number): number {
  if (playing && story) {
    goTo(step + seconds * story.playback.stepsPerSecond * (slow ? SLOW : 1));
    if (step >= story.playback.last) setPlaying(false);
  }
  return step;
}

const seen = (entry: Entry) => entry.kind === 'score' || entry.kind === 'save' || entry.kind === 'near-miss';

/** `at` is in seconds from the start of the match. */
async function open(number: number, at?: number) {
  const mine = ++asked;
  setPlaying(false);
  for (const each of games.querySelectorAll('button')) each.ariaCurrent = String(each.value === String(number));
  try {
    const game = await loadGame(number);
    if (mine !== asked) return;
    stage?.dispose();
    story = storyOf(game);
    const { playback, entries } = story;
    const name = namesOf(game.start.cast);
    title.textContent = `Game ${number}`;
    time.min = String(playback.first);
    time.max = String(playback.last);
    goTo(at === undefined ? playback.first : at * playback.stepsPerSecond);
    moments.replaceChildren(...entries.filter(seen).map((entry) => {
      const button = el('button', { type: 'button', className: entry.kind }, el('time', {}, timeOf(playback, entry.step)), entryWords(entry, name));
      button.addEventListener('click', () => {
        const from = ('shot' in entry && entry.shot ? entry.shot.step : entry.step) - LEAD_SECONDS * playback.stepsPerSecond;
        goTo(from);
        setPlaying(true);
        showAddress(number, from / playback.stepsPerSecond);
      });
      return button;
    }));
    if (!moments.childElementCount) moments.append(el('p', {}, 'Nobody scored.'));
    if (controls) controls.hidden = false;
    stage = createStage(byId('stage', HTMLElement), game, playback, onFrame);
    say('');
    showAddress(number, at);
  } catch (error) {
    console.warn(error);
    if (mine === asked) say(`Game ${number} will not open. It may have been cleared away: only the last hundred are kept.`);
  }
}

/** So that the page can be sent to somebody at this moment. */
function showAddress(number: number, at?: number) {
  history.replaceState(null, '', `?game=${number}${at === undefined ? '' : `&at=${Math.max(0, Math.round(at))}`}`);
}

function rowFor({ number, at, mode, score, seconds }: GameSummary) {
  const when = new Date(at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const button = el('button', { type: 'button', value: String(number) },
    `Game ${number}: ${scoreWords(score)}`, el('small', {}, `${mode === 'practice' ? 'Practice, ' : ''}${when}, ${clockTime(seconds)} long`));
  button.addEventListener('click', () => void open(number));
  return button;
}

playButton.addEventListener('click', () => {
  if (!playing && story && step >= story.playback.last) goTo(story.playback.first);
  setPlaying(!playing);
});
slowButton.addEventListener('click', () => {
  slow = !slow;
  slowButton.ariaPressed = String(slow);
});
byId('back', HTMLButtonElement).addEventListener('click', () => goTo(step - BACK_SECONDS * (story?.playback.stepsPerSecond ?? 0)));
time.addEventListener('input', () => goTo(Number(time.value)));

try {
  const list = await listGames();
  games.replaceChildren(...list.map(rowFor));
  const address = new URLSearchParams(location.search);
  const wanted = Number(address.get('game')) || list[0]?.number;
  if (wanted === undefined) say('No games yet. Play one, and then come back to watch it.');
  else await open(wanted, address.has('at') ? Number(address.get('at')) || 0 : undefined);
} catch (error) {
  console.warn(error);
  say('The games will not come. Is the server running?');
}
