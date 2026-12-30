import type { Audio } from '../../src/presentation/audio/audio.ts';
import { cfg } from '../../src/content/config.ts';
import type { Sound } from '../../src/content/sound.ts';
import { chip, createControls, group, type Limit } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import { createRecordBox } from './record_box.ts';

/** The take that holds what was recorded here. */
export const OUR_OWN = 'Our own';

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const seconds = (value: number) => `${value} s`;

/** The settings for the one sound that is picked. */
export function createPanel(root: HTMLElement, audio: Audio, { edit, hear, isPlaying, keep }: {
  edit(sound: Sound): void;
  hear(keepGoing?: boolean): void;
  /** Whether the picked sound is going round now. */
  isPlaying(): boolean;
  keep(voice: Float32Array): Promise<void>;
}) {
  const recorder = createRecordBox(audio, keep);
  let sound: Sound | undefined;
  let refresh = () => {};

  function build(shown: Sound) {
    const controls = createControls();
    const now = () => sound ?? shown;
    const change = (part: Partial<Sound>) => edit({ ...now(), ...part });

    function slider(label: string, key: 'volume' | 'pitch' | 'vary' | 'climb' | 'duck', limit: Limit, say: (value: number) => string) {
      const input = controls.range(label, limit, () => now()[key], (value) => change({ [key]: value }));
      // On letting go rather than on every nudge, or dragging would be a machine gun.
      if (!shown.loop) input.addEventListener('change', () => hear());
      const output = el('output');
      controls.onRefresh(() => (output.textContent = say(now()[key])));
      return el('div', { className: 'row' }, label, input, output);
    }

    const limits = cfg('audio.limits');
    const takes = shown.takes.map((take, i) =>
      controls.toggle('radio', 'take', chip(take.name), () => now().take === i, () => {
        change({ take: i });
        hear(true);
      }));
    const again = el('button', { type: 'button', className: 'big' }, '▶ Play again');
    if (shown.loop) controls.onRefresh(() => (again.textContent = isPlaying() ? '■ Stop' : '▶ Play'));
    again.addEventListener('click', () => hear());

    const ours = shown.takes[shown.take]?.name === OUR_OWN ? shown.takes[shown.take]!.files : [];
    const recordings = ours.map((file, i) => {
      const bin = el('button', { type: 'button', className: 'big', ariaLabel: `Take out number ${i + 1}` }, `${i + 1} ✕`);
      bin.addEventListener('click', () => {
        const takes = now().takes.map((take) =>
          take.name === OUR_OWN ? { ...take, files: take.files.filter((each) => each !== file) } : take);
        // With other choices to fall back on, an empty one would only be a button that does nothing.
        const left = takes.filter(({ name, files }) => name !== OUR_OWN || files.length > 0);
        change(left.length === takes.length || !left.length ? { takes } : { takes: left, take: 0 });
      });
      return bin;
    });

    root.replaceChildren(
      el('div', {}, el('h2', {}, shown.name), el('p', {}, shown.when)),
      again,
      ...(takes.length > 1 ? [group('Which one?', 'takes', ...takes)] : []),
      ...(shown.loop ? [] : [recorder.element]),
      ...(recordings.length ? [group('Take one out', '', ...recordings)] : []),
      el('div', {},
        slider('Volume', 'volume', limits.volume, percent),
        slider('Pitch', 'pitch', limits.pitch, signed),
        ...(shown.loop ? [] : [
          slider('Mix it up', 'vary', limits.vary, (value) => (value ? `±${value}` : 'off')),
          slider('Hush music', 'duck', limits.duck, (value) => (value ? seconds(value) : 'off')),
        ]),
        ...(shown.climb ? [slider('Combo climb', 'climb', limits.climb, signed)] : [])),
    );
    refresh = controls.refresh;
  }

  return {
    refresh: () => refresh(),
    show(next: Sound) {
      if (next.id !== sound?.id) recorder.reset();
      const look = ({ id, takes, take }: Sound) => JSON.stringify([id, takes, takes[take]?.name === OUR_OWN]);
      const rebuild = !sound || look(next) !== look(sound);
      sound = next;
      if (rebuild) build(next);
      refresh();
    },
  };
}
