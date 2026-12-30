import type { Character } from '../../src/content/character.ts';
import { type ClipId, clips } from '../../src/presentation/animation/clips.ts';
import { surprise } from '../../src/presentation/characters/surprise.ts';
import { createPlayerStand } from '../../src/presentation/player_stand.ts';
import { byId, el } from '../shared/dom.ts';
import { isUnsaved } from '../shared/files.ts';
import { createSaveBar, stopTelling, tell } from '../shared/save_bar.ts';
import { createCards } from './cards.ts';
import { createPanel } from './panel.ts';
import { characterFiles, copyEntry, isUntouched, loadPlayers, newEntry, type PlayerEntry } from './players.ts';

const gameView = byId('game-view', HTMLButtonElement);

let entries: PlayerEntry[] = [newEntry()];
let selected: PlayerEntry = entries[0] ?? newEntry();
let serverMissing = false;

const stage = createPlayerStand(byId('stage', HTMLElement), showClip);
const panel = createPanel(byId('controls', HTMLElement), edit);
const showCards = createCards(byId('cards', HTMLElement), select);
const saveBar = createSaveBar<Character, PlayerEntry>({
  kind: characterFiles,
  what: 'player',
  situation: () => ({
    problem: selected.draft.name.trim() ? undefined : 'Give your player a name, then you can save.',
    undo: isUntouched(selected) ? undefined : selected.saved || selected.beforeSurprise ? 'Undo' : 'Bin it',
    done: `${selected.draft.name} is ready to play!`,
  }),
  onUndo: undo,
  onDone(entry, worked) {
    if (worked) entry.beforeSurprise = undefined;
    if (entry === selected) select(entry);
    else refresh();
    if (worked && serverMissing) void load();
  },
});

function refresh() {
  showCards(entries, selected);
  saveBar.show(selected);
}

function select(entry: PlayerEntry) {
  selected = entry;
  panel.show(entry.draft);
  stage.show(entry.draft);
  refresh();
}

function edit(character: Character) {
  selected.draft = character;
  stage.show(character);
  refresh();
}

function add(entry: PlayerEntry) {
  entries.push(entry);
  select(entry);
  panel.focusName();
}

function undo() {
  const name = (selected.saved ?? selected.draft).name.trim() || 'this player';
  if (selected.beforeSurprise) {
    if (!window.confirm(`Put ${name} back to how they were before Surprise me?`)) return;
    selected.draft = selected.beforeSurprise;
    selected.beforeSurprise = undefined;
    select(selected);
    return;
  }
  const question = selected.saved ? `Undo the changes to ${name}?` : `Throw ${name} away?`;
  if (!window.confirm(question)) return;
  if (selected.saved) {
    selected.draft = selected.saved;
    select(selected);
    return;
  }
  entries = entries.filter((entry) => entry !== selected);
  if (!entries.length) entries.push(newEntry());
  select(entries[0] ?? newEntry());
}

async function load() {
  stopTelling();
  try {
    const { entries: loaded, broken } = await loadPlayers();
    // Whatever was started while waiting, or while the server was off, is kept.
    const started = entries.filter((entry) => !isUntouched(entry));
    const keep = started.includes(selected);
    // One of them may have been saved since, and two cards must never share a file.
    const kept = new Set(started.map((entry) => entry.saved?.id));
    entries = [...loaded.filter((entry) => !kept.has(entry.saved?.id)), ...started];
    serverMissing = false;
    if (!entries.length) entries.push(newEntry());
    if (!keep) select(entries[0] ?? newEntry());
    else refresh();
    if (broken.length) {
      tell(`These saved players would not open, so they are not here: ${broken.join(', ')}. Everyone else is fine.`,
        { OK: stopTelling });
    }
  } catch (error) {
    console.warn(error);
    serverMissing = true;
    tell('Your saved players cannot be found right now. Ask a grown-up to start the game server. You can still make a new player!',
      { 'Try again': load });
  }
}

const clipButtons = new Map<string, HTMLButtonElement>();
for (const id of Object.keys(clips) as ClipId[]) {
  const button = el('button', { type: 'button' }, clips[id].label);
  button.addEventListener('click', () => stage.play(id));
  clipButtons.set(id, button);
}
byId('clips', HTMLElement).append(...clipButtons.values());

function showClip(current: ClipId) {
  for (const [id, button] of clipButtons) button.ariaPressed = String(id === current);
}

function showGameView(on: boolean) {
  document.body.classList.toggle('game', on);
  gameView.textContent = on ? 'Close up' : 'Game view';
  void stage.setView(on ? 'game' : 'close');
}
gameView.addEventListener('click', () => showGameView(!document.body.classList.contains('game')));
byId('closer', HTMLButtonElement).addEventListener('click', () => stage.zoom(1));
byId('further', HTMLButtonElement).addEventListener('click', () => stage.zoom(-1));
byId('new', HTMLButtonElement).addEventListener('click', () => {
  showGameView(false);
  const untouched = entries.find(isUntouched);
  if (untouched) {
    select(untouched);
    panel.focusName();
  } else add(newEntry());
});
byId('copy', HTMLButtonElement).addEventListener('click', () =>
  add(copyEntry(selected, entries.map(({ draft }) => draft.name.trim()))),
);
byId('surprise', HTMLButtonElement).addEventListener('click', () => {
  if (isUnsaved(selected)) selected.beforeSurprise ??= selected.draft;
  edit(surprise(selected.draft));
  panel.show(selected.draft);
});
window.addEventListener('beforeunload', (event) => {
  if (entries.some((entry) => isUnsaved(entry) && !isUntouched(entry))) event.preventDefault();
});

select(selected);
await load();
