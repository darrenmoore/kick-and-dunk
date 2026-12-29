import { createControls, group } from '../../../tools/shared/controls.ts';
import { el } from '../../../tools/shared/dom.ts';
import { loadContent, saveContent } from '../../content/client.ts';
import { cfg, setCfg } from '../../content/config.ts';
import type { ConfigPath, ConfigValue } from '../../core/config_store.ts';
import type camera from '../../../content/config/camera.json';
import type difficulty from '../../../content/config/difficulty.json';
import type excitement from '../../../content/config/excitement.json';
import type game from '../../../content/config/game.json';
import type { Computer } from '../../simulation/ai/bot.ts';

/** The files with a `tuning` list. Each setting in a list is a path in its own file. */
const FILES = ['game', 'difficulty', 'camera', 'excitement'] as const;
type Files = { game: typeof game; difficulty: typeof difficulty; camera: typeof camera; excitement: typeof excitement };
type Path = ConfigPath<Files>;
/** Settings that are one number, with their file in front. */
type NumberPath = { [P in Path]: ConfigValue<Files, P> extends number ? P : never }[Path];

const isGroup = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The group holding the last part of a dotted path. */
function find(root: unknown, path: string): { group: Record<string, unknown>; key: string } {
  const keys = path.split('.');
  const key = keys.pop() ?? '';
  let at = root;
  for (const step of keys) at = isGroup(at) ? at[step] : undefined;
  if (!isGroup(at) || typeof at[key] !== 'number') throw new Error(`There is no number at "${path}"`);
  return { group: at, key };
}

function isNumberPath(path: string): path is NumberPath {
  find(Object.fromEntries(FILES.map((file) => [file, cfg(file)])), path);
  return true;
}

/**
 * What the files say, which a moved slider no longer does. Filled in once for the page and not for each game, because
 * what was dragged stays in force after Stop playing.
 */
const inFile = new Map<NumberPath, number>();

/**
 * Sliders that change how it plays at once. The lists and their ranges are `tuning` in those files in content/config/. `{level}` and
 * `{style}` in a setting are those of the team that is being played against. Without any, as in practice, they are left out.
 */
export function createSliders(against?: Computer): HTMLElement[] {
  const named = (setting: string) => setting
    .replace('{level}', `levels.${against?.difficulty}`)
    .replace('{style}', against?.style ? `styles.${against.style}` : `levels.${against?.difficulty}`);
  const controls = createControls();
  const changed = () => [...inFile].filter(([path, value]) => cfg(path) !== value);

  const message = el('p');
  message.setAttribute('role', 'status');
  const save = el('button', { type: 'button', className: 'yellow' }, 'Save');
  const putBack = el('button', { type: 'button' }, 'Put it back');
  const say = (text: string) => void (message.textContent = text);
  const showChanged = () => {
    const none = !changed().length;
    save.disabled = putBack.disabled = none;
    say(none ? 'Drag something, then play.' : 'Not saved yet. Saving starts the practice again.');
  };

  const lists = FILES.flatMap((file) => cfg(`${file}.tuning`).map(({ title, sliders }) => ({ file, title, sliders: sliders.filter(({ setting }) => against || !setting.includes('{')) })))
    .filter(({ sliders }) => sliders.length > 0);
  const groups = lists.map(({ file, title, sliders }) => group(title, '', ...sliders.map(({ setting: inside, label, ...range }) => {
    const setting = `${file}.${named(inside)}`;
    if (!isNumberPath(setting)) throw new Error(`No setting called ${setting}`);
    if (!inFile.has(setting)) inFile.set(setting, cfg(setting));
    const value = el('output');
    controls.onRefresh(() => void (value.textContent = String(cfg(setting))));
    const slider = controls.range(label, range, () => cfg(setting), (next) => {
      setCfg(setting, next);
      controls.refresh();
      showChanged();
    });
    // A slider that is still in use would take the arrow keys away from the player.
    slider.addEventListener('pointerup', () => slider.blur());
    return el('div', { className: 'slider' }, el('span', {}, label), value, slider);
  })));

  putBack.addEventListener('click', () => {
    for (const [path, value] of inFile) setCfg(path, value);
    controls.refresh();
    showChanged();
    putBack.blur();
  });

  save.addEventListener('click', async () => {
    save.disabled = true;
    save.blur();
    const mine = changed().map(([path]) => [path, cfg(path)] as const);
    try {
      // Only what was dragged goes into the files as they are now, so nobody else's changes are lost.
      const names = FILES.filter((name) => mine.some(([path]) => path.startsWith(`${name}.`)));
      const files = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await loadContent('config', name)] as const)));
      for (const [path, value] of mine) {
        const { group: place, key } = find(files, path);
        place[key] = value;
      }
      // A saved setting reloads every open page. This brings this one straight back to playing.
      const address = new URL(location.href);
      address.searchParams.set('play', '');
      address.searchParams.set('debug', '');
      history.replaceState(null, '', address);
      // Together, because the page has gone by the time that a second one could wait for the first.
      await Promise.all(names.map((name) => {
        const file = files[name];
        if (!isGroup(file)) throw new Error(`${name}.json is not a list of settings`);
        return saveContent('config', name, file);
      }));
      for (const [path, value] of mine) inFile.set(path, value);
      showChanged();
      say('Saved!');
    } catch (error) {
      console.warn(error);
      save.disabled = false;
      say('That did not save. Is the server running?');
    }
  });

  controls.refresh();
  showChanged();
  return [el('h2', {}, 'How it plays'), el('div', { className: 'sliders' }, ...groups), message, el('div', { className: 'save' }, save, putBack)];
}
