import type { Arena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { characterFiles } from '../character/players.ts';
import { byId, el } from '../shared/dom.ts';
import { copyName, isUnsaved, loadEntries } from '../shared/files.ts';
import { createSaveBar, stopTelling, tell } from '../shared/save_bar.ts';
import { type ArenaEntry, arenaFiles, loadArenas, problemWith } from './arenas.ts';
import { createPanel } from './panel.ts';
import { createStage } from './stage.ts';

const list = byId('arenas', HTMLElement);
const buttons = new Map<ArenaEntry, HTMLButtonElement>();

let entries: ArenaEntry[] = [];
let selected: ArenaEntry | undefined;

const stage = createStage(byId('stage', HTMLElement));
const panel = createPanel(byId('controls', HTMLElement), edit);
const saveBar = createSaveBar<Arena>({
  kind: arenaFiles,
  what: 'arena',
  situation: ({ draft, saved }) => ({
    problem: problemWith(draft),
    undo: saved ? 'Undo' : 'Bin it',
    done: `${draft.name} is ready to play in!`,
  }),
  onUndo: undo,
  onDone(entry) {
    if (entry === selected) select(entry);
    else refresh();
  },
});

function addButton(entry: ArenaEntry) {
  const button = el('button', { type: 'button' });
  button.addEventListener('click', () => select(entry));
  buttons.set(entry, button);
  list.append(button);
  return button;
}

function refresh() {
  document.body.classList.toggle('empty', !selected);
  for (const [entry, button] of buttons) {
    if (entries.includes(entry)) continue;
    button.remove();
    buttons.delete(entry);
  }
  for (const entry of entries) {
    const button = buttons.get(entry) ?? addButton(entry);
    const { colors, name } = entry.draft;
    const label = name.trim() || 'New arena';
    button.textContent = label;
    button.ariaLabel = isUnsaved(entry) ? `${label}, not saved yet` : label;
    button.ariaCurrent = String(entry === selected);
    button.style.setProperty('--left', colors.left);
    button.style.setProperty('--right', colors.right);
    button.classList.toggle('unsaved', isUnsaved(entry));
  }
  if (selected) saveBar.show(selected);
}

function select(entry: ArenaEntry | undefined) {
  selected = entry;
  if (entry) {
    panel.show(entry);
    stage.show(entry.draft, false);
  }
  refresh();
}

function edit(arena: Arena) {
  if (!selected) return;
  selected.draft = arena;
  stage.show(arena, true);
  refresh();
}

function undo(entry: ArenaEntry) {
  const name = (entry.saved ?? entry.draft).name.trim() || 'this arena';
  if (!window.confirm(entry.saved ? `Undo the changes to ${name}?` : `Throw ${name} away?`)) return;
  if (entry.saved) {
    entry.draft = entry.saved;
    select(entry);
  } else {
    entries = entries.filter((other) => other !== entry);
    select(entries[0]);
  }
}

function copy() {
  if (!selected) return;
  const { draft } = selected;
  const suggestion = copyName(draft.name, entries.map((entry) => entry.draft.name.trim()), cfg('arenas.limits.nameLength'));
  const name = window.prompt('What is the new arena called?', suggestion)?.trim();
  if (!name) return;
  const entry: ArenaEntry = {
    // No id yet, so it can never be mistaken for the one it came from. The first save gives it one.
    draft: { ...draft, id: '', name: name.slice(0, cfg('arenas.limits.nameLength')) },
  };
  entries.push(entry);
  select(entry);
}

async function load() {
  stopTelling();
  try {
    const { entries: loaded, broken } = await loadArenas();
    entries = loaded;
    select(entries[0]);
    if (broken.length) {
      tell(`These arenas would not open, so they are not here: ${broken.join(', ')}. The others are fine.`, { OK: stopTelling });
    }
  } catch (error) {
    console.warn(error);
    tell('The arenas cannot be found right now. Ask a grown-up to start the game server.', { 'Try again': load });
    return;
  }
  try {
    const { entries: players } = await loadEntries(characterFiles);
    stage.setPlayers(players.map(({ saved }) => saved).sort((a, b) => b.number - a.number));
  } catch (error) {
    console.warn('The players would not load, so the pitch is empty:', error);
  }
}

/** A button that stays down. */
function onToggle(id: string, change: (on: boolean) => void) {
  const button = byId(id, HTMLButtonElement);
  button.addEventListener('click', () => {
    const on = button.ariaPressed !== 'true';
    button.ariaPressed = String(on);
    change(on);
  });
}
onToggle('look', stage.lookAround);
onToggle('walls', stage.showWalls);
onToggle('low', (on) => stage.setQuality(on ? 'low' : 'high'));
onToggle('full', (on) => document.body.classList.toggle('full', on));
byId('goal-left', HTMLButtonElement).addEventListener('click', () => stage.score('left'));
byId('goal-right', HTMLButtonElement).addEventListener('click', () => stage.score('right'));
byId('copy', HTMLButtonElement).addEventListener('click', copy);
window.addEventListener('beforeunload', (event) => {
  if (entries.some(isUnsaved)) event.preventDefault();
});

refresh();
await load();
