import { checksFor } from './check.ts';
import { cfg } from './config.ts';

/** One voice of the several that say the words together. The first is the clearest, and the others keep to its length. */
export interface Layer {
  voice: string;
  /** Semitones up or down. */
  pitch: number;
  /** Next to the first layer: 1 is exactly as long. */
  speed: number;
  gain: number;
  /** Seconds after the first. */
  late: number;
  pan: number;
  fx: string;
}
/** A sound of the game underneath the words. `at` is how far into them, from 0 to 1. */
export interface Under { file: string; at: number; gain: number }

/** How a voice sounds, whatever it says. A style is one of these with a name. */
export interface Manner {
  pitch: number;
  speed: number;
  clear: number;
  grit: number;
  /** Least and most. Each version of a voice has another amount, so that it is never quite the same. */
  echo: [number, number];
  /** Seconds that the echo goes on. */
  tail: number;
  boom: number;
  repeats: number;
  stutter: number;
  /** Semitones that it slides up towards the end. */
  rise: number;
  layers: Layer[];
}

/** What the stadium says at one moment, and how: the recipe for assets/audio/say-<id>-*.ogg. The game itself only knows those. */
export interface Voice extends Manner {
  version: 1;
  id: string;
  name: string;
  /** When it is heard, for the tool. */
  when: string;
  /** The style it started from. */
  style: string;
  /** With more than one, they take turns. */
  lines: string[];
  under: Under[];
}

export function parseVoice(value: unknown): Voice {
  const { fail, object, list, name, slug, within } = checksFor('Voice');
  const limits = cfg('voices.limits');
  const file = object(value, 'file');
  if (file.version !== 1) fail('version', '1');
  const oneOf = (given: unknown, field: string, all: readonly { readonly id: string }[]) =>
    all.find(({ id }) => id === given)?.id ?? fail(field, all.map(({ id }) => id).join(' or '));

  const lines = list(file.lines, 'lines').map((line) => name(line, 'line', cfg('voices.lines.length')));
  if (!lines.length || lines.length > cfg('voices.lines.most')) fail('lines', `1 to ${cfg('voices.lines.most')} of them`);
  if (!lines.every((line) => /[a-z0-9]/i.test(line))) fail('line', 'words that can be said');
  const [least, most, ...more] = list(file.echo, 'echo').map((each) => within(each, 'echo', limits.echo));
  if (least === undefined || most === undefined || more.length || least > most) return fail('echo', 'the least and the most');
  const layers = list(file.layers, 'layers').map((entry): Layer => {
    const layer = object(entry, 'layer');
    return {
      voice: oneOf(layer.voice, 'voice', cfg('voices.voices')),
      pitch: within(layer.pitch, 'layer pitch', limits.pitch),
      speed: within(layer.speed, 'layer speed', limits.speed),
      gain: within(layer.gain, 'gain', limits.gain),
      late: within(layer.late, 'late', limits.late),
      pan: within(layer.pan, 'pan', limits.pan),
      fx: oneOf(layer.fx, 'fx', cfg('voices.fx')),
    };
  });
  if (!layers.length || layers.length > limits.layers) fail('layers', `1 to ${limits.layers} of them`);

  return {
    version: 1,
    id: slug(file.id, 'id'),
    name: name(file.name, 'name', limits.nameLength),
    when: name(file.when, 'when', limits.whenLength),
    style: name(file.style, 'style', limits.nameLength),
    lines,
    pitch: within(file.pitch, 'pitch', limits.pitch),
    speed: within(file.speed, 'speed', limits.speed),
    clear: within(file.clear, 'clear', limits.clear),
    grit: within(file.grit, 'grit', limits.grit),
    echo: [least, most],
    tail: within(file.tail, 'tail', limits.tail),
    boom: within(file.boom, 'boom', limits.boom),
    repeats: within(file.repeats, 'repeats', limits.repeats),
    stutter: within(file.stutter, 'stutter', limits.stutter),
    rise: within(file.rise, 'rise', limits.rise),
    layers,
    under: list(file.under, 'under').map((entry): Under => {
      const under = object(entry, 'under');
      return { file: slug(under.file, 'under file'), at: within(under.at, 'at', limits.at), gain: within(under.gain, 'gain', limits.gain) };
    }),
  };
}
