// Makes the crowd's sounds that follow how exciting a match is, out of recordings that are in assets/audio/ already.
//   node scripts/sound/crowd.mjs [word]     only the ones with this word in their name
import { resolve } from 'node:path';
import { fade, level, makeLoop, RATE, readSound, writeSound } from './files.mjs';
import { createSynth } from './synth.mjs';

const recording = (name, cut) => readSound(resolve(import.meta.dirname, `../../assets/audio/${name}.ogg`), cut)[0];
/** The same thing a little higher or lower, so that a piece used twice is not heard twice. */
const at = (samples, speed) => Float32Array.from({ length: Math.floor(samples.length / speed) - 1 }, (_, i) => {
  const place = i * speed;
  const whole = Math.floor(place);
  return samples[whole] + (samples[whole + 1] - samples[whole]) * (place - whole);
});
/** Higher or lower all the way through, from one speed to the other: voices that rise or sink. */
const glide = (samples, from, to) => {
  const out = [];
  for (let place = 0; place < samples.length - 1; place += from + (to - from) * (place / samples.length)) {
    const whole = Math.floor(place);
    out.push(samples[whole] + (samples[whole + 1] - samples[whole]) * (place - whole));
  }
  return Float32Array.from(out);
};
/** One after another, each blended into the next. */
const chain = (pieces, overlap) => pieces.reduce((all, piece) => {
  const n = Math.round(overlap * RATE);
  const out = new Float32Array(all.length + piece.length - n);
  out.set(all);
  piece.forEach((sample, i) => {
    const place = all.length - n + i;
    if (i >= n) return void (out[place] = sample);
    const turn = (i / n) * (Math.PI / 2);
    out[place] = all[place] * Math.cos(turn) + sample * Math.sin(turn);
  });
  return out;
});
/** Takes off what is above (`low`) or below (`high`) this many hertz. */
const only = (samples, { low, high }) => {
  let [down, last, up] = [0, 0, 0];
  const [a, b] = [1 - Math.exp((-2 * Math.PI * (low ?? RATE / 2)) / RATE), Math.exp((-2 * Math.PI * (high ?? 1)) / RATE)];
  return samples.map((x) => {
    down += a * (x - down);
    up = b * (up + down - last);
    last = down;
    return up;
  });
};
const mix = (...layers) => Float32Array.from({ length: Math.max(...layers.map(([samples]) => samples.length)) }, (_, i) =>
  layers.reduce((sum, [samples, gain]) => sum + (samples[i] ?? 0) * gain, 0));
const evenly = (samples) => level([samples])[0];

/** Sixty people clapping, each at a speed and with hands of their own. Not in time, so that it fits any music. */
function claps(seconds) {
  const synth = createSynth(seconds, 71);
  const { random } = synth;
  for (let person = 0; person < 60; person++) {
    const every = 0.2 + random() * 0.11;
    const pitch = 900 + random() * 1500;
    const near = 0.25 + random() ** 3;
    for (let start = random() * every; start < seconds - 0.06; start += every * (0.93 + random() * 0.14)) {
      synth.hiss({ start, length: 0.028 + random() * 0.02, cutoff: pitch * (0.9 + random() * 0.2), type: 'band', q: 0.55, gain: near * (0.7 + random() * 0.5), attack: 0.0008 });
    }
  }
  return synth.room(0.35, 0.9).done();
}

/** The same people, all together: one slow clap after another, a little apart as people are. */
function clapsTogether(seconds, every) {
  const synth = createSynth(seconds, 72);
  const { random } = synth;
  for (let person = 0; person < 60; person++) {
    const pitch = 800 + random() * 1200;
    const near = 0.25 + random() ** 3;
    const late = random() * 0.05;
    for (let start = 0.05; start < seconds - 0.12; start += every) {
      synth.hiss({ start: start + late + random() * 0.025, length: 0.03 + random() * 0.02, cutoff: pitch * (0.9 + random() * 0.2), type: 'band', q: 0.55, gain: near * (0.7 + random() * 0.5), attack: 0.0008 });
    }
  }
  return synth.room(0.35, 0.9).done();
}

const recipes = {
  /** Nothing has happened for a while, and the stand asks for something. The blend is as long as one clap, so that it goes round in time. */
  'crowd-come-on': () => makeLoop([clapsTogether(6.75, 0.75)], 0.75),
  /** A stand that claps along, with some of the real cheering a long way behind it. */
  'crowd-claps': () => {
    const long = claps(13.5);
    const behind = chain([recording('crowd-murmur', { from: 2, to: 9 }), recording('crowd-murmur', { from: 20, to: 28 })], 1);
    return makeLoop([mix([evenly(long), 1], [only(evenly(behind), { high: 500, low: 5000 }), 0.35])], 1.5);
  },
  /** The steady part of a real roar, dull as if it came from behind a wall: held back, and never quite let go. */
  'crowd-rumble': () => {
    const [one, two] = [recording('crowd-roar-stadium-1', { from: 1.2, to: 4.8 }), recording('crowd-roar-stadium-2', { from: 0.6, to: 4.6 })];
    const long = chain([one, two, at(one, 0.94), at(two, 1.05)].map(evenly), 0.9);
    return makeLoop([only(only(long, { low: 1500, high: 90 }), { low: 3200 })], 1.2);
  },
  /** "Oooh!" from people who are pleased. Shorter and softer at the start than the one for a near miss. */
  'crowd-wow-1': () => fade([mix([at(recording('crowd-oooh-1'), 1.06), 1], [only(recording('crowd-cheer-1', { from: 0.3, to: 1.8 }), { low: 2500 }), 0.3])], 0.07, 0.4),
  'crowd-wow-2': () => fade([mix([at(recording('crowd-oooh-group', { from: 0.35 }), 1.03), 1], [only(recording('crowd-cheer-2', { from: 0.4, to: 1.9 }), { low: 2200 }), 0.3])], 0.09, 0.4),
  'crowd-wow-3': () => fade([mix([at(recording('crowd-oooh-2'), 0.95), 1], [only(recording('crowd-roar-fans', { from: 0.4, to: 1.7 }), { low: 2000 }), 0.35])], 0.06, 0.45),
  'crowd-wow-4': () => fade([mix([at(recording('crowd-oooh-group', { from: 0.35 }), 0.93), 0.8], [at(recording('crowd-oooh-1'), 0.97), 0.7])], 0.08, 0.4),
  /** "Oooooh!" for the best there is: more people, longer, and it rises. */
  'crowd-wow-big-1': () => fade([mix([glide(recording('crowd-oooh-1'), 0.92, 1.12), 1], [glide(recording('crowd-oooh-group', { from: 0.3 }), 0.95, 1.1), 0.8], [only(recording('crowd-cheer-1', { from: 0.3, to: 2.2 }), { low: 3000 }), 0.45])], 0.05, 0.6),
  'crowd-wow-big-2': () => fade([mix([glide(recording('crowd-oooh-group', { from: 0.3 }), 0.9, 1.14), 1], [glide(recording('crowd-oooh-2'), 0.95, 1.1), 0.9], [only(recording('crowd-cheer-2', { from: 0.4, to: 2.3 }), { low: 3000 }), 0.45])], 0.05, 0.6),
  /** "Ohhh...": it was going to be a big shot, and then it was nothing. Everybody breathes out: short, soft and sinking. */
  'crowd-ohh-1': () => fade([only(glide(recording('crowd-oooh-1', { from: 0.25, to: 1.2 }), 1, 0.78), { low: 1800 })], 0.06, 0.5),
  'crowd-ohh-2': () => fade([only(glide(recording('crowd-oooh-2', { from: 0.2, to: 1.1 }), 0.96, 0.76), { low: 1800 })], 0.06, 0.5),
  /** "Awww!" when the others have scored: friendly, sinking, and soon over. */
  'crowd-aww-1': () => fade([mix([only(glide(recording('crowd-oooh-group', { from: 0.35, to: 1.75 }), 0.98, 0.74), { low: 2600 }), 1], [only(glide(recording('crowd-oooh-1', { from: 0.2, to: 1.5 }), 0.9, 0.7), { low: 2200 }), 0.5])], 0.08, 0.6),
  'crowd-aww-2': () => fade([mix([only(glide(recording('crowd-oooh-2', { from: 0.15, to: 1.5 }), 0.95, 0.72), { low: 2600 }), 1], [only(glide(recording('crowd-oooh-group', { from: 0.4, to: 1.6 }), 0.86, 0.7), { low: 2200 }), 0.5])], 0.08, 0.6),
  /** Everybody breathes in at once: a cheer the wrong way round, which grows and then stops. */
  'crowd-gasp-1': () => fade([only(recording('crowd-cheer-1', { from: 0.35, to: 0.95 }).reverse(), { low: 3800, high: 350 })], 0.35, 0.05),
  'crowd-gasp-2': () => fade([only(recording('crowd-cheer-2', { from: 0.4, to: 1.05 }).reverse(), { low: 3400, high: 350 })], 0.4, 0.05),
};

const word = process.argv[2] ?? '';
for (const [name, recipe] of Object.entries(recipes)) if (name.includes(word)) writeSound(name, level(recipe()));
