import { cfg } from '../../src/content/config.ts';
import type { Layer, Manner, Voice } from '../../src/content/voice.ts';
import { chip, createControls, group } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import { folded, sliderRow } from '../shared/rows.ts';

type Slider = Exclude<keyof Manner, 'echo' | 'layers'>;
const WHOLE: readonly (readonly [Slider, string, string?])[] = [
  ['pitch', 'Pitch'], ['speed', 'Speed'], ['clear', 'Clear'], ['grit', 'Grit'], ['boom', 'Boom'],
  ['rise', 'Slide up'], ['repeats', 'Say it again'], ['stutter', 'St-stutter'],
];
const LAYER: readonly (readonly [Exclude<keyof Layer, 'voice' | 'fx'>, string])[] = [
  ['pitch', 'Pitch'], ['speed', 'Speed'], ['gain', 'Loud'], ['late', 'Late'], ['pan', 'Left, right'],
];
const NEW_LAYER: Layer = { voice: 'af_heart', pitch: 0, speed: 1, gain: 0.4, late: 0, pan: 0, fx: 'none' };

/** Style, sliders and layers of the voice that is picked. */
export function createPanel(root: HTMLElement, { edit, hear }: { edit(voice: Voice): void; hear(): void }) {
  let voice: Voice | undefined;
  let built = '';
  let isOpen = false;
  let refresh = () => {};

  function build(shown: Voice) {
    const controls = createControls();
    const now = () => voice ?? shown;
    const change = (part: Partial<Voice>) => edit({ ...now(), ...part });
    const changeLayer = (at: number, part: Partial<Layer>) =>
      change({ layers: now().layers.map((layer, i) => (i === at ? { ...layer, ...part } : layer)) });
    const limits = cfg('voices.limits');

    const styles = cfg('voices.styles').map(({ name, ...manner }) =>
      controls.toggle('radio', 'style', chip(name), () => now().style === name, () => {
        change({ ...structuredClone(manner) as Manner, style: name });
        hear();
      }));

    function echo(label: string, side: 0 | 1) {
      return sliderRow(controls, label, limits.echo, () => now().echo[side], (value) => {
        const [least, most] = now().echo;
        // One pushes the other along, so that the least is never more than the most.
        change({ echo: side === 0 ? [value, Math.max(value, most)] : [Math.min(least, value), value] });
      });
    }

    const layers = shown.layers.map((_, i) => {
      const pick = (label: string, all: readonly { readonly id: string; readonly name: string }[], key: 'voice' | 'fx') => {
        const select = el('select', { ariaLabel: `${label} of layer ${i + 1}` }, ...all.map(({ id, name }) => el('option', { value: id }, name)));
        select.addEventListener('change', () => changeLayer(i, { [key]: select.value }));
        controls.onRefresh(() => (select.value = now().layers[i]?.[key] ?? ''));
        return select;
      };
      const out = el('button', { type: 'button', className: 'big', ariaLabel: `Take out layer ${i + 1}`, hidden: shown.layers.length < 2 }, '✕');
      out.addEventListener('click', () => {
        change({ layers: now().layers.filter((_, at) => at !== i) });
        hear();
      });
      return el('div', { className: 'layer', role: 'group', ariaLabel: `Layer ${i + 1}` },
        el('div', { className: 'pick' }, pick('Voice', cfg('voices.voices'), 'voice'), pick('Effect', cfg('voices.fx'), 'fx'), out),
        ...LAYER.map(([key, label]) => sliderRow(controls, label, limits[key], () => now().layers[i]?.[key] ?? 0, (value) => changeLayer(i, { [key]: value }))));
    });
    const add = el('button', { type: 'button', className: 'big', hidden: shown.layers.length >= limits.layers }, 'Add a layer');
    add.addEventListener('click', () => {
      change({ layers: [...now().layers, NEW_LAYER] });
      hear();
    });
    const fold = folded('Layers', isOpen, ...layers, add);
    fold.addEventListener('toggle', () => (isOpen = fold.open));

    root.replaceChildren(
      group('Style', 'styles', ...styles),
      group('Echo', 'rows', echo('Least', 0), echo('Most', 1), sliderRow(controls, 'How long', limits.tail, () => now().tail, (tail) => change({ tail }), 's')),
      group('The whole shout', 'rows', ...WHOLE.map(([key, label]) => sliderRow(controls, label, limits[key], () => now()[key], (value) => change({ [key]: value })))),
      fold);
    refresh = controls.refresh;
  }

  // On letting go rather than on every nudge, because each voice takes a moment to make. A style or a button asks by itself.
  root.addEventListener('change', (event) => {
    if (event.target instanceof HTMLSelectElement || (event.target instanceof HTMLInputElement && event.target.type === 'range')) hear();
  });

  return {
    show(shown: Voice) {
      voice = shown;
      // The same controls stay while a slider is held.
      const shape = `${shown.id} ${shown.layers.length}`;
      if (shape !== built) build(shown);
      built = shape;
      refresh();
    },
  };
}
