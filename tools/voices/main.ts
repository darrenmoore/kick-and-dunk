import { cfg } from '../../src/content/config.ts';
import { freeId } from '../../src/content/check.ts';
import { parseVoice, type Voice } from '../../src/content/voice.ts';
import { byId, el } from '../shared/dom.ts';
import { type Entry, type FileKind, isUnsaved, loadEntries } from '../shared/files.ts';
import { createSaveBar, stopTelling, tell } from '../shared/save_bar.ts';
import { createPanel } from './panel.ts';

type VoiceEntry = Entry<Voice>;
const voiceFiles: FileKind<Voice> = { folder: 'voices', parse: parseVoice, newId: (name, taken) => freeId(name, taken, 'voice') };

const list = byId('list', HTMLElement);
const words = byId('words', HTMLElement);
const making = byId('making', HTMLElement);
const buttons = new Map<VoiceEntry, HTMLButtonElement>();
let entries: VoiceEntry[] = [];
let selected: VoiceEntry | undefined;

/** Asks the server for a voice. It is made there, because the maker is far too big for a page. */
async function ask(path: string, voice: Voice) {
  const response = await fetch(`/api/voices/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(voice) });
  if (!response.ok) throw new Error(`Making the voice answered ${response.status}`);
  return response;
}

const player = new Audio();
let turn = 0;
/** The version heard last, so that a slider is compared with the same echo. */
let version = 1;
async function hear(which = version) {
  if (!selected || problemWith(selected.draft)) return;
  version = which;
  const mine = ++turn;
  player.pause();
  making.textContent = 'Making it… new words take a little longer.';
  try {
    const sound = await (await ask(`try/${which}/${cfg('voices.versions')}`, selected.draft)).blob();
    if (mine !== turn) return;
    URL.revokeObjectURL(player.src);
    player.src = URL.createObjectURL(sound);
    making.textContent = '';
    await player.play();
  } catch (error) {
    // Another press stopped this one, which is what she wanted.
    if (mine !== turn) return;
    console.warn(error);
    making.textContent = 'That voice could not be made. Ask a grown-up to look at the game server.';
  }
}

function problemWith(voice: Voice): string | undefined {
  if (!voice.lines.length) return 'Type something to say, then you can save.';
  try {
    parseVoice(voice);
    return undefined;
  } catch {
    return 'Use some letters in the words, then you can save.';
  }
}

const panel = createPanel(byId('controls', HTMLElement), { edit, hear: () => void hear() });
const saveBar = createSaveBar<Voice>({
  kind: voiceFiles,
  what: 'voice',
  situation: ({ draft }) => {
    const problem = problemWith(draft);
    return { undo: 'Undo', done: `${draft.name} is saved!`, ...(problem ? { problem } : {}) };
  },
  onUndo(entry) {
    if (entry.saved && window.confirm(`Undo the changes to ${entry.draft.name}?`)) {
      entry.draft = entry.saved;
      select(entry);
    }
  },
  onDone(entry, worked) {
    refresh();
    if (worked && entry.saved) void keep(entry.saved);
  },
});

/** The recipe is saved. This makes the sounds that the game plays from it. */
async function keep(voice: Voice) {
  making.textContent = `Putting ${voice.name} in the game…`;
  try {
    await ask(`keep/${voice.id}/${cfg('voices.versions')}`, voice);
    stopTelling();
    making.textContent = `${voice.name} is in the game! Refresh the game to hear it.`;
  } catch (error) {
    console.warn(error);
    making.textContent = '';
    tell(`${voice.name} is saved, but the game still has the old voice.`, { 'Try again': () => void keep(voice) });
  }
}

function edit(voice: Voice) {
  if (!selected) return;
  selected.draft = voice;
  refresh();
}

function refresh() {
  document.body.classList.toggle('empty', !selected);
  for (const [entry, button] of buttons) {
    button.ariaCurrent = String(entry === selected);
    button.ariaLabel = isUnsaved(entry) ? `${entry.draft.name}, not saved yet` : entry.draft.name;
    button.classList.toggle('unsaved', isUnsaved(entry));
  }
  if (!selected) return;
  panel.show(selected.draft);
  saveBar.show(selected);
}

function select(entry: VoiceEntry) {
  selected = entry;
  const boxes = Array.from({ length: cfg('voices.lines.most') }, (_, i) => {
    const box = el('input', {
      type: 'text', className: 'line', maxLength: cfg('voices.lines.length'), value: entry.draft.lines[i] ?? '', autocomplete: 'off', spellcheck: false,
      ariaLabel: `Words ${i + 1}`, placeholder: i ? 'Something else it can say' : 'What it says',
    });
    box.addEventListener('input', () => {
      edit({ ...entry.draft, lines: boxes.map(({ value }) => value.trim()).filter(Boolean) });
    });
    box.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') void hear(i + 1);
    });
    return box;
  });
  const versions = cfg('voices.versions');
  const tries = Array.from({ length: versions }, (_, i) => {
    const button = el('button', { type: 'button', className: 'big' }, `▶ ${i + 1}${i === 0 ? ' Least echo' : i === versions - 1 ? ' Most echo' : ''}`);
    button.addEventListener('click', () => void hear(i + 1));
    return button;
  });
  words.replaceChildren(
    el('h2', {}, entry.draft.name),
    el('p', {}, `${entry.draft.when}. The game plays another one of these ${versions} each time.`),
    ...boxes,
    el('div', { className: 'hear', role: 'group', ariaLabel: 'Listen' }, ...tries));
  version = 1;
  refresh();
}

async function load() {
  stopTelling();
  try {
    const { entries: loaded, broken } = await loadEntries(voiceFiles);
    const order = cfg('voices.order') as readonly string[];
    const place = ({ draft }: VoiceEntry) => (order.includes(draft.id) ? order.indexOf(draft.id) : order.length);
    entries = loaded.sort((a, b) => place(a) - place(b) || a.draft.id.localeCompare(b.draft.id));
    buttons.clear();
    for (const entry of entries) {
      const button = el('button', { type: 'button' }, entry.draft.name);
      button.addEventListener('click', () => {
        select(entry);
        void hear();
      });
      buttons.set(entry, button);
    }
    list.replaceChildren(...buttons.values());
    if (entries[0]) select(entries[0]);
    if (broken.length) tell(`These voices would not open, so they are not here: ${broken.join(', ')}. The others are fine.`, { OK: stopTelling });
  } catch (error) {
    console.warn(error);
    tell('The voices cannot be found right now. Ask a grown-up to start the game server.', { 'Try again': load });
  }
}

window.addEventListener('beforeunload', (event) => {
  if (entries.some(isUnsaved)) event.preventDefault();
});

refresh();
await load();
