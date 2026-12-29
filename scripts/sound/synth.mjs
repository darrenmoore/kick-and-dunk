// A very small synthesiser: layers of notes and hiss added together.
import { RATE } from './files.mjs';

const TAU = Math.PI * 2;
const SHAPES = {
  sine: (p) => Math.sin(p * TAU),
  triangle: (p) => 1 - 4 * Math.abs(p - 0.5),
  square: (p) => (p < 0.5 ? 1 : -1),
  saw: (p) => 2 * p - 1,
};

/** A number, a slide [from, to] over the length of the layer, or a function of 0 to 1. */
const at = (value, t) =>
  typeof value === 'function' ? value(t) : Array.isArray(value) ? value[0] * (value[1] / value[0]) ** t : value;

/** Hz of a note counted in semitones from middle C. */
export const note = (semitones) => 261.63 * 2 ** (semitones / 12);

/** The same seed always gives the same sound, so running the script again changes nothing. */
export function createSynth(seconds, seed = 1) {
  const out = new Float32Array(Math.round(seconds * RATE));
  let state = seed * 2654435761 >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };

  /** Quick rise, then dies away; `hold` keeps it at full until the last bit. */
  function envelope(i, n, attack, hold) {
    const t = i / RATE;
    const rise = Math.min(1, t / attack);
    const left = 1 - i / n;
    return rise * (hold ? Math.min(1, left / (1 - hold)) : left ** 2.5);
  }

  function filtered(cutoff, q) {
    let low = 0, band = 0;
    return (x, t, type) => {
      const f = 2 * Math.sin(Math.PI * Math.min(at(cutoff, t), 7000) / RATE);
      let high = 0;
      for (let pass = 0; pass < 2; pass++) {
        high = x - low - q * band;
        band += f * 0.5 * high;
        low += f * 0.5 * band;
      }
      return type === 'band' ? band * q : type === 'high' ? high : low;
    };
  }

  const synth = {
    random,
    tone({ start = 0, length = seconds - start, hz, shape = 'sine', gain = 1, attack = 0.002, hold = 0, voices = 1, spread = 0.006, cutoff, vibrato = 0 }) {
      const from = Math.round(start * RATE), n = Math.round(length * RATE);
      const phases = Array.from({ length: voices }, () => (voices > 1 ? random() : 0));
      const filter = cutoff ? filtered(cutoff, 0.9) : undefined;
      for (let i = 0; i < n && from + i < out.length; i++) {
        const t = i / n;
        const base = at(hz, t) * (1 + vibrato * Math.sin((TAU * 5.5 * i) / RATE));
        let sum = 0;
        for (let v = 0; v < voices; v++) {
          phases[v] = (phases[v] + (base * (1 + spread * (v - (voices - 1) / 2))) / RATE) % 1;
          sum += SHAPES[shape](phases[v]);
        }
        const x = sum / Math.sqrt(voices);
        out[from + i] += (filter ? filter(x, t, 'low') : x) * envelope(i, n, attack, hold) * gain;
      }
      return synth;
    },
    hiss({ start = 0, length = seconds - start, cutoff, type = 'low', q = 0.7, gain = 1, attack = 0.002, hold = 0, flutter = 0 }) {
      const from = Math.round(start * RATE), n = Math.round(length * RATE);
      const filter = filtered(cutoff, q);
      for (let i = 0; i < n && from + i < out.length; i++) {
        const shake = flutter ? 0.55 + 0.45 * Math.sin((TAU * flutter * i) / RATE) : 1;
        out[from + i] += filter(random() * 2 - 1, i / n, type) * envelope(i, n, attack, hold) * gain * shake;
      }
      return synth;
    },
    /** A struck thing: many notes at once, the higher ones dying sooner. */
    strike({ start = 0, hz, partials, length, gain = 1 }) {
      partials.forEach((ratio, i) =>
        synth.tone({ start, hz: hz * ratio, length: length / (1 + i * 0.45), gain: gain / (1 + i * 0.6), attack: 0.001 }));
      return synth;
    },
    /** Pushes it into a warm crunch. */
    drive(amount) {
      out.forEach((x, i) => (out[i] = Math.tanh(x * amount)));
      return synth;
    },
    /** The echo of a big place. */
    room(amount, size = 1) {
      const wet = new Float32Array(out.length);
      for (const [delay, keep] of [[0.0297, 0.78], [0.0371, 0.76], [0.0411, 0.74], [0.0437, 0.72]]) {
        const gap = Math.round(delay * size * RATE), line = new Float32Array(out.length);
        let soft = 0;
        for (let i = 0; i < out.length; i++) {
          soft += 0.35 * ((i >= gap ? line[i - gap] : 0) - soft);
          line[i] = out[i] + soft * keep;
          wet[i] += (line[i] - out[i]) * 0.25;
        }
      }
      wet.forEach((x, i) => (out[i] += x * amount));
      return synth;
    },
    done: () => out,
  };
  return synth;
}
