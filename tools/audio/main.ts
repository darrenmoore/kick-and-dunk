import { freeId } from '../../src/content/check.ts';
import { cfg } from '../../src/content/config.ts';
import { parseSound, type Sound } from '../../src/content/sound.ts';
import { createAudio } from '../../src/presentation/audio/audio.ts';
import { pickFile } from '../../src/presentation/audio/variation.ts';
import { createVolumes } from '../../src/presentation/audio/volumes.ts';
import { byId, el } from '../shared/dom.ts';
import { type Entry, type FileKind, isUnsaved, loadEntries } from '../shared/files.ts';
import { createSaveBar, stopTelling, tell } from '../shared/save_bar.ts';
import { createMixer } from './mixer.ts';
import { createMoments, momentNames } from './moments.ts';
import { createMusicList, playlist } from './music.ts';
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
/** What was picked on the tab that is not open. */
let others: SoundEntry | undefined;

const isPlace = ({ draft }: SoundEntry) => draft.channel === 'music' && draft.loop;
const places = () => entries.filter(isPlace);
/** A track is heard by itself, wherever it is ticked. */
const TRACK = 'track-heard-here';
const JOIN_SECONDS = 4;
let track: string | undefined;
const trackPlaying = () => (audio.isPlaying(TRACK) ? track : undefined);

const volumes = createVolumes();
const audio = createAudio([], volumes);
createMixer(byId('mixer', HTMLElement), volumes, audio);

const panel = createPanel(byId('controls', HTMLElement), audio, {
  edit, hear, keep,
  isPlaying: () => !!selected && (isPlace(selected) ? !!trackPlaying() : audio.isPlaying(selected.draft.id)),
});
const musicList = createMusicList(byId('track-list', HTMLElement), {
  playing: trackPlaying,
  selected: () => selected,
  hear: (file) => (trackPlaying() === file ? stopTrack() : playTrack(file)),
  hearJoin(file) {
    stopTrack();
    playTrack(file, JOIN_SECONDS);
  },
  pick: select,
  edit(place, sound) {
    select(place);
    edit(sound);
  },
});
const saveBar = createSaveBar<Sound>({
  kind: soundFiles,
  what: 'sound',
  situation: ({ draft }) => ({
    undo: 'Undo',
    done: `${draft.name} is in the game!`,
    ...(draft.loop && !playlist(draft).length ? { problem: `Tick at least one track for ${draft.name}, then you can save.` } : {}),
  }),
  onUndo(entry) {
    if (entry.saved && window.confirm(`Undo the changes to ${entry.draft.name}?`)) use(entry, entry.saved);
    showUnsavedPlace(entry);
  },
  onDone(entry, worked) {
    use(entry, entry.draft);
    // The ticks for every place are in one list, so one Save is for all of them.
    const next = worked ? showUnsavedPlace(entry) : undefined;
    if (next && playlist(next.draft).length) saveBar.save(next);
  },
});

const hype = byId('hype', HTMLInputElement);
hype.addEventListener('input', () => audio.setHype(hype.valueAsNumber));
const momentButtons = new Map(momentNames.map((name) => {
  const button = el('button', { type: 'button', ariaPressed: 'false' }, name);
  button.addEventListener('click', () => {
    if (button.ariaPressed === 'true') return moments.stop();
    if (!trackPlaying()) playMatchMusic();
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

function playTrack(file: string, beforeEnd?: number) {
  const like = selected && isPlace(selected) ? selected : places()[0];
  if (!like) return;
  track = file;
  audio.update({ ...like.draft, id: TRACK, takes: [{ name: 'Track', files: [file] }], take: 0 });
  audio.play(TRACK, { beforeEnd });
  refresh();
}

const stopTrack = () => loop(TRACK, false);

/** One of the ticked ones, as the game does it. */
function playFrom(place: SoundEntry | undefined) {
  const files = place ? playlist(place.draft) : [];
  if (files.length) playTrack(pickFile(files, track, Math.random()));
}
const playMatchMusic = () => playFrom(entries.find(({ draft }) => draft.id === 'match-music'));

/** Goes to a place whose ticks are not saved yet, if `entry` is a place too. */
function showUnsavedPlace(entry: SoundEntry) {
  const next = selected === entry && isPlace(entry) ? places().find(isUnsaved) : undefined;
  if (next) select(next);
  return next;
}

let combo = 0;
let lastCombo = 0;
/**
 * Plays the picked sound. Pressing a combo again quickly goes one step up, as it does in a match. A loop
 * is switched on or off, or with `keepGoing` only ever on.
 */
function hear(keepGoing = false) {
  if (!selected) return;
  if (isPlace(selected)) return trackPlaying() ? stopTrack() : playFrom(selected);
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
  byId('music', HTMLButtonElement).ariaPressed = String(!!trackPlaying());
  byId('crowd', HTMLButtonElement).ariaPressed = String(audio.isPlaying('crowd-murmur'));
  musicList.refresh();
  panel.refresh();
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
  // Its volume and pitch are heard on whatever track is playing.
  if (track && isPlace(entry) && trackPlaying()) audio.update({ ...sound, id: TRACK, takes: [{ name: 'Track', files: [track] }], take: 0 });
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
  const sections = cfg('audio.groups').flatMap((name) => {
    const here = entries.filter((entry) => entry.draft.group === name && !isPlace(entry));
    if (!here.length) return [];
    const row = el('div');
    for (const entry of here) {
      const button = el('button', { type: 'button' }, entry.draft.name);
      button.addEventListener('click', () => {
        select(entry);
        hear();
      });
      buttons.set(entry, button);
      row.append(button);
    }
    return el('section', { ariaLabel: name }, el('h2', {}, name), row);
  });
  byId('sound-list', HTMLElement).replaceChildren(...sections);
  musicList.draw(places());
}

/** The tab is in the address, so a refresh and the back button keep it. */
function showTab() {
  const isMusic = location.hash === '#music';
  byId('sound-list', HTMLElement).hidden = isMusic;
  byId('track-list', HTMLElement).hidden = !isMusic;
  for (const link of byId('tabs', HTMLElement).querySelectorAll('a')) {
    if (link.hash === (isMusic ? '#music' : '#sounds')) link.ariaCurrent = 'page';
    else link.ariaCurrent = null;
  }
  if (selected && isPlace(selected) === isMusic) return;
  const next = others ?? entries.find((entry) => isPlace(entry) === isMusic);
  others = selected;
  if (next) select(next);
}
window.addEventListener('hashchange', showTab);

async function load() {
  stopTelling();
  try {
    const { entries: loaded, broken } = await loadEntries(soundFiles);
    entries = loaded.sort((a, b) => a.draft.id.localeCompare(b.draft.id));
    for (const { draft } of entries) audio.update(draft);
    draw();
    const first = entries.find(({ draft }) => draft.group === cfg('audio.groups')[0]) ?? entries[0];
    others = undefined;
    if (first) select(first);
    showTab();
    if (broken.length) {
      tell(`These sounds would not open, so they are not here: ${broken.join(', ')}. The others are fine.`, { OK: stopTelling });
    }
    void audio.preload();
  } catch (error) {
    console.warn(error);
    tell('The sounds cannot be found right now. Ask a grown-up to start the game server.', { 'Try again': load });
  }
}

byId('music', HTMLButtonElement).addEventListener('click', () => (trackPlaying() ? stopTrack() : playMatchMusic()));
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
