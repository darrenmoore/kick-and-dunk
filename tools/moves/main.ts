import { savedArenas } from '../../src/content/arena_files.ts';
import { savedCharacters } from '../../src/content/character_files.ts';
import { cfg, setCfg } from '../../src/content/config.ts';
import { rivalsOf, team } from '../../src/content/lookup.ts';
import type { Move, MoveNumbers } from '../../src/content/moves.ts';
import { herTeam, matesOf, whoSheIs } from '../../src/game/arcade/choice.ts';
import { createInput } from '../../src/game/input/input.ts';
import { capFor } from '../../src/game/input/key_caps.ts';
import { byId, el } from '../shared/dom.ts';
import { isUnsaved } from '../shared/files.ts';
import { createSaveBar, stopTelling, tell } from '../shared/save_bar.ts';
import { type Attempt, type Circumstances, createAttempt, isScoring, tryOften } from '../../src/game/training/attempt.ts';
import { createLesson } from './lesson.ts';
import { buttonOf, builtIn, isSuper, loadMoves, type MoveEntry, moveFiles, problemWith } from './moves.ts';
import { createPanel, type Others } from './panel.ts';
import { createStage } from '../../src/game/training/stage.ts';
import { createTwoPeople } from './two_people.ts';

const SLOW = 0.25;
/** After a slider has been still for this long, the move is done again with the new number. */
const REST_MS = 350;
/** Of each picture's time, how much goes to counting how often it works. */
const COUNT_MS = 9;

const address = new URLSearchParams(location.search);
const list = byId('moves', HTMLElement);
const buttons = new Map<MoveEntry, HTMLButtonElement>();
const [again, turn, slowButton, pauseButton, stepButton, oftenButton] =
  ['again', 'mine', 'slow', 'pause', 'step', 'often'].map((id) => byId(id, HTMLButtonElement)) as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
const now = byId('now', HTMLOutputElement);
const many = byId('many', HTMLOutputElement);
const [beforePart, afterPart, marker] = [byId('before', HTMLElement), byId('after', HTMLElement), byId('marker', HTMLElement)];

let entries: MoveEntry[] = [];
let selected: MoveEntry | undefined;
let attempt: Attempt | undefined;
let others: Others = { defender: 'stands', keeper: 'easy' };
let slow = false;
let paused = false;
let steps = 0;
let rest: ReturnType<typeof setTimeout> | undefined;

/** Whoever she is in the game, against the star and the keeper of another team. */
function chooseCast() {
  const all = savedCharacters();
  const her = whoSheIs();
  const [theirs = ''] = rivalsOf(herTeam());
  const them = all.find(({ id }) => id === team(theirs).star);
  const keeper = all.find((each) => each.team === theirs && each.role === 'keeper');
  const mate = her && matesOf(her).find(({ role }) => role === 'player');
  if (!her || !them || !keeper || !mate) throw new Error('The moves need her, a friend, somebody of another team, and their keeper');
  return { her, them, keeper, mate };
}
const cast = chooseCast();
const arenas = savedArenas();
const arena = arenas.find(({ id }) => id === (address.get('arena') ?? cfg('arenas.default'))) ?? arenas[0];
if (!arena) throw new Error('There is no arena to play in');

const input = createInput();
const twoPeople = createTwoPeople(input);
/** With a friend she always has keys: all of them, or those of the left half. */
const herInput: typeof input = {
  ...input,
  lastUsed: () => (others.defender === 'friend' ? 'keyboard' : input.lastUsed()),
  get keyboard() { return others.defender === 'friend' ? twoPeople.herKeyboard() : input.keyboard; },
};
const lesson = createLesson(byId('line', HTMLElement), { input: herInput, onNext: () => start() });

const stage = createStage(byId('stage', HTMLElement), {
  arena, cast: [cast.her, cast.them, cast.keeper, cast.mate], input: herInput,
  commands() {
    if (others.defender === 'friend') return twoPeople.commands();
    const hers = input.command();
    return { hers, friends: hers };
  },
  pace: () => (paused ? 0 : (slow ? SLOW : 1) * lesson.pace(attempt)),
  onStep,
  onPause: () => setPaused(!paused),
});

const panel = createPanel(byId('controls', HTMLElement), {
  others: () => others,
  twoPeople: () => twoPeople.whose(cast.her.name, cast.them.name),
  onOthers(next) {
    others = next;
    twoPeople.set(others.defender === 'friend');
    // The buttons show her keys, and with a friend those can be others.
    refresh();
    forgetCount();
    start();
  },
  onChange: edit,
});
const saveBar = createSaveBar<Move, MoveEntry>({
  kind: moveFiles,
  what: 'move',
  situation: ({ draft }) => ({ problem: problemWith(draft), undo: 'Undo', done: `${draft.name} is in the game! Refresh the game to play with it.` }),
  onUndo(entry) {
    if (!window.confirm(`Undo the changes to ${entry.saved.name}?`)) return;
    entry.draft = entry.saved;
    use(entry);
    select(entry);
  },
  onDone(entry) {
    use(entry);
    if (entry === selected) panel.show(entry);
    refresh();
  },
});

/** The game's own code reads it from the settings, so that is where a draft has to be to be played. */
const use = ({ draft }: MoveEntry) => setCfg(`moves.${draft.id}`, draft);

const circumstances = (): Circumstances => {
  const seed = Number(address.get('seed') ?? Date.now() % 100_000);
  return { arena, cast, seed, ...others };
};

/** From the beginning: by itself, or up to the moment where she has to press. */
function start() {
  clearTimeout(rest);
  if (!selected) return;
  steps = 0;
  lesson.begin();
  lesson.say('');
  try {
    attempt = createAttempt(selected.draft.id, circumstances(), { byHand: lesson.isOn });
  } catch (error) {
    // Such as a moment that nobody has made a scene for.
    console.warn(error);
    attempt = undefined;
    return tell(`${selected.draft.name} cannot be shown here yet. In a game it may work.`, { OK: stopTelling });
  }
  input.startFresh();
  stage.play(attempt);
  showProgress();
}

function onStep(going: Attempt) {
  steps++;
  if (selected) {
    lesson.stepped(going, selected.draft);
    if (!lesson.isOn && steps === WAITS && !going.hasStarted) lesson.say(whyNot(going, selected.draft));
  }
  showProgress();
}
/** Enough steps for every scene and press. */
const WAITS = 40;

function whyNot({ button, her }: Attempt, draft: Move): string {
  if (others.defender === 'nobody' && !isScoring(draft.id) && button !== 'run') return `${draft.name} needs somebody in the way`;
  const other = entries.find(({ draft: { id } }) => id === (her.move?.id ?? her.can[button]));
  return other && other !== selected ? `From here that button does a ${other.draft.name}` : `${draft.name} did not start from here. Try more reach`;
}

function showProgress() {
  if (!selected || !attempt) return;
  const { windUp, recovery } = selected.draft.numbers;
  const { move } = attempt.her;
  const isDoing = move?.id === selected.draft.id;
  const seconds = steps / cfg('game.simulation.stepsPerSecond');
  const { through } = move ?? { through: 0 };
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  const text = isDoing ? (through < 1 ? `winding up ${percent(through)}` : `after the hit ${percent(through - 1)}`) : attempt.hasStarted ? (attempt.cameOff ? 'it worked!' : 'over') : 'waiting';
  now.textContent = `${seconds.toFixed(2)} s, ${text}`;
  const all = windUp + recovery || 1;
  beforePart.style.width = percent(windUp / all);
  afterPart.style.width = percent(recovery / all);
  marker.style.left = percent(isDoing ? (through < 1 ? through * windUp : windUp + (through - 1) * recovery) / all : attempt.hasStarted ? 1 : 0);
}

function setPaused(on: boolean) {
  paused = on;
  pauseButton.textContent = on ? 'Play' : 'Pause';
  pauseButton.ariaPressed = String(on);
}

function addButton(entry: MoveEntry) {
  const button = el('button', { type: 'button', className: isSuper(entry.draft) ? 'super' : '' });
  button.addEventListener('click', () => select(entry));
  buttons.set(entry, button);
  list.append(button);
  return button;
}

function refresh() {
  document.body.classList.toggle('empty', !selected);
  for (const entry of entries) {
    const button = buttons.get(entry) ?? addButton(entry);
    const { draft } = entry;
    const label = draft.name.trim() || entry.saved.name;
    const press = buttonOf(draft);
    button.replaceChildren(...(press ? [capFor(herInput, press)] : []), label);
    button.ariaLabel = isUnsaved(entry) ? `${label}, not saved yet` : label;
    button.ariaCurrent = String(entry === selected);
    button.classList.toggle('unsaved', isUnsaved(entry));
  }
  if (selected) saveBar.show(selected);
}

/** One press on a move does it. */
function select(entry: MoveEntry) {
  if (entry !== selected) lesson.set(lesson.isOn);
  selected = entry;
  panel.show(entry);
  forgetCount();
  setPaused(false);
  refresh();
  const { searchParams, href } = new URL(location.href);
  searchParams.set('move', entry.draft.id);
  history.replaceState(null, '', `${href.split('?')[0]}?${searchParams}`);
  start();
}

function edit(draft: Move, what?: keyof MoveNumbers) {
  if (!selected) return;
  selected.draft = draft;
  use(selected);
  forgetCount();
  refresh();
  showProgress();
  if (what === 'reach') stage.showReach(draft.numbers.reach);
  if (!what) return;
  clearTimeout(rest);
  rest = setTimeout(start, REST_MS);
}

/** Goes up whenever a count is no longer about what is on show. */
let counted = 0;
function forgetCount() {
  counted++;
  many.textContent = '';
}

async function count() {
  const mine = ++counted;
  if (!selected) return;
  const { id } = selected.draft;
  const did = isScoring(id) ? 'goes in' : 'works';
  // Nobody is there to press for a friend.
  const each = tryOften(id, { ...circumstances(), defender: others.defender === 'friend' ? 'stands' : others.defender });
  for (;;) {
    const until = performance.now() + COUNT_MS;
    while (performance.now() < until) {
      const { done, value } = each.next();
      if (done) {
        if (!many.textContent) many.textContent = 'It never started from here.';
        return;
      }
      many.textContent = value.tried ? `It ${did} ${value.cameOff} times out of ${value.tried}` : '';
    }
    await new Promise(requestAnimationFrame);
    if (mine !== counted) return;
  }
}

async function load() {
  stopTelling();
  let broken: string[] = [];
  try {
    ({ entries, broken } = await loadMoves());
  } catch (error) {
    console.warn(error);
    entries = builtIn();
    tell('You can play with the moves, but not save them. Ask a grown-up to start the game server.', { OK: stopTelling });
  }
  // What is in the files now, and not what was there when this page was made.
  entries.forEach(use);
  if (broken.length) tell(`These moves would not open, so they are not here: ${broken.join(', ')}. The others are fine.`, { OK: stopTelling });
  await stage.ready();
  const first = entries.find(({ draft: { id } }) => id === address.get('move')) ?? entries[0];
  if (first) select(first);
  else refresh();
}

again.addEventListener('click', () => {
  setPaused(false);
  start();
});
function setTurn(on: boolean) {
  lesson.set(on);
  turn.ariaPressed = String(on);
}
turn.addEventListener('click', () => {
  setTurn(!lesson.isOn);
  setPaused(false);
  start();
});
slowButton.addEventListener('click', () => {
  slow = !slow;
  slowButton.ariaPressed = String(slow);
});
pauseButton.addEventListener('click', () => setPaused(!paused));
stepButton.addEventListener('click', () => {
  setPaused(true);
  stage.oneStep();
});
oftenButton.addEventListener('click', () => void count());
// Otherwise the arrow keys would go on moving the slider, and the space bar would press the button again, while she wants to run.
document.addEventListener('click', ({ target, detail }) => {
  const isPointer = detail > 0;
  if (isPointer && target instanceof HTMLElement && !target.closest('input[type="text"], label.field')) (document.activeElement as HTMLElement | null)?.blur();
});
window.addEventListener('beforeunload', (event) => {
  if (entries.some(isUnsaved)) event.preventDefault();
});

// The title opens the page this way.
if (address.has('turn')) setTurn(true);
refresh();
await load();
