import { freeId } from '../../src/content/check.ts';
import { cfg } from '../../src/content/config.ts';
import { parseSound, type Sound } from '../../src/content/sound.ts';
import { createAudio } from '../../src/presentation/audio/audio.ts';
import { createVolumes } from '../../src/presentation/audio/volumes.ts';
import { byId, el } from '../shared/dom.ts';
import { type Entry, type FileKind, isUnsaved, loadEntries } from '../shared/files.ts';
import { createSaveBar, stopTelling, tell } from '../shared/save_bar.ts';
import { createMixer } from './mixer.ts';
import { createMoments, momentNames } from './moments.ts';
import { createPanel, OUR_OWN } from './panel.ts';
import { asBuffer, saveVoice } from './voice.ts';

type SoundEntry = Entry<Sound>;
const soundFiles: FileKind<Sound> = {
  folder: 'audio',
  parse: parseSound,
  newId: (name, taken) => freeId(name, taken, 'sound'),
};

const buttons = new Map<SoundEntry, HTMLButtonElement>();
let entries: SoundEntry[] = [];
let selected: SoundEntry | undefined;

const volumes = createVolumes();
const audio = createAudio([], volumes);
createMixer(byId('mixer', HTMLElement), volumes, audio);

const panel = createPanel(byId('controls', HTMLElement), audio, { edit, hear, keep });
const saveBar = createSaveBar<Sound>({
  kind: soundFiles,
  what: 'sound',
  situation: ({ draft }) => ({ undo: 'Undo', done: `${draft.name} is in the game!` }),
  onUndo(entry) {
    if (entry.saved && window.confirm(`Undo the changes to ${entry.draft.name}?`)) use(entry, entry.saved);
  },
  onDone: (entry) => use(entry, entry.draft),
});

const hype = byId('hype', HTMLInputElement);
hype.addEventListener('input', () => audio.setHype(hype.valueAsNumber));
const momentButtons = new Map(momentNames.map((name) => {
  const button = el('button', { type: 'button', ariaPressed: 'false' }, name);
  button.addEventListener('click', () => {
    if (button.ariaPressed === 'true') return moments.stop();
    if (!audio.isPlaying('match-music')) loop('match-music', true);
    if (!audio.isPlaying('crowd-murmur')) loop('crowd-murmur', true);
    moments.run(name);
  });
  return [name, button];
}));
byId('moments', HTMLElement).append(...momentButtons.values());
const moments = createMoments(audio, {
  onHype(value) {
    hype.valueAsNumber = value;
    audio.setHype(value);
  },
  onSound: flash,
  onChange(running) {
    for (const [name, button] of momentButtons) button.ariaPressed = String(name === running);
  },
});

function flash(id: string) {
  const button = [...buttons].find(([entry]) => entry.draft.id === id)?.[1];
  if (!button) return;
  button.classList.add('playing');
  setTimeout(refresh, 250);
}

function loop(id: string, on: boolean) {
  if (on) audio.play(id);
  else audio.stop(id);
  refresh();
}

let combo = 0;
let lastCombo = 0;
/**
 * Plays the picked sound. Pressing a combo again quickly goes one step up, as it does in a match. A loop
 * is switched on or off, or with `keepGoing` only ever on.
 */
function hear(keepGoing = false) {
  if (!selected) return;
  const { id, loop: loops } = selected.draft;
  if (loops) return loop(id, keepGoing || !audio.isPlaying(id));
  combo = performance.now() - lastCombo < 1200 ? combo + 1 : 0;
  lastCombo = performance.now();
  audio.play(id, { step: combo });
  flash(id);
}

function refresh() {
  document.body.classList.toggle('empty', !selected);
  for (const [entry, button] of buttons) {
    const { id, name, loop: loops } = entry.draft;
    button.ariaLabel = isUnsaved(entry) ? `${name}, not saved yet` : name;
    button.ariaCurrent = String(entry === selected);
    button.classList.toggle('unsaved', isUnsaved(entry));
    button.classList.toggle('silent', !entry.draft.takes[entry.draft.take]?.files.length);
    button.classList.toggle('playing', loops && audio.isPlaying(id));
  }
  byId('music', HTMLButtonElement).ariaPressed = String(audio.isPlaying('match-music'));
  byId('crowd', HTMLButtonElement).ariaPressed = String(audio.isPlaying('crowd-murmur'));
  if (selected) saveBar.show(selected);
}

function select(entry: SoundEntry) {
  if (entry !== selected) lastCombo = 0;
  selected = entry;
  panel.show(entry.draft);
  refresh();
}

function use(entry: SoundEntry, sound: Sound) {
  entry.draft = sound;
  audio.update(sound);
  if (entry === selected) panel.show(sound);
  refresh();
}

function edit(sound: Sound) {
  if (selected) use(selected, sound);
}

/** A new recording joins the others of its kind, and the sound uses them from now on. */
async function keep(voice: Float32Array) {
  const entry = selected;
  if (!entry) return;
  const file = await saveVoice(entry.draft.id, voice);
  audio.addRecording(file, asBuffer(voice));
  const { draft } = entry;
  const old = draft.takes.find(({ name }) => name === OUR_OWN);
  const ours = { name: OUR_OWN, files: [...(old?.files ?? []), file] };
  const takes = old ? draft.takes.map((take) => (take === old ? ours : take)) : [...draft.takes, ours];
  use(entry, { ...draft, takes, take: takes.indexOf(ours) });
  // "Keep it" already means save. If something else was picked meanwhile, this one shows as not saved.
  if (entry === selected) byId('save', HTMLButtonElement).click();
}

function draw() {
  buttons.clear();
  const sections = cfg('audio.groups').map((name) => {
    const section = el('section', { ariaLabel: name }, el('h2', {}, name));
    for (const entry of entries.filter(({ draft }) => draft.group === name)) {
      const button = el('button', { type: 'button' }, entry.draft.name);
      button.addEventListener('click', () => {
        select(entry);
        hear();
      });
      buttons.set(entry, button);
      section.append(button);
    }
    return section;
  });
  byId('sounds', HTMLElement).replaceChildren(...sections);
}

async function load() {
  stopTelling();
  try {
    const { entries: loaded, broken } = await loadEntries(soundFiles);
    entries = loaded.sort((a, b) => a.draft.id.localeCompare(b.draft.id));
    for (const { draft } of entries) audio.update(draft);
    draw();
    const first = entries.find(({ draft }) => draft.group === cfg('audio.groups')[0]) ?? entries[0];
    if (first) select(first);
    if (broken.length) {
      tell(`These sounds would not open, so they are not here: ${broken.join(', ')}. The others are fine.`, { OK: stopTelling });
    }
    void audio.preload();
  } catch (error) {
    console.warn(error);
    tell('The sounds cannot be found right now. Ask a grown-up to start the game server.', { 'Try again': load });
  }
}

byId('music', HTMLButtonElement).addEventListener('click', () => loop('match-music', !audio.isPlaying('match-music')));
byId('crowd', HTMLButtonElement).addEventListener('click', () => loop('crowd-murmur', !audio.isPlaying('crowd-murmur')));
const hurry = byId('hurry', HTMLButtonElement);
hurry.addEventListener('click', () => {
  const on = hurry.ariaPressed !== 'true';
  hurry.ariaPressed = String(on);
  audio.setHurry(on);
});
window.addEventListener('beforeunload', (event) => {
  if (entries.some(isUnsaved)) event.preventDefault();
});

refresh();
await load();
