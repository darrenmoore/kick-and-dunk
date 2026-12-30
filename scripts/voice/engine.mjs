// Makes the shouts of the stadium: says the words with Kokoro, then layers, bends and echoes them. Used by server/voices.ts for
// /tools/voices/. Needs ffmpeg and kokoro-js on this computer; the game itself needs neither, because it plays the finished files.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fade, level, RATE } from '../sound/level.mjs';

const root = resolve(import.meta.dirname, '../..');
/** Words that were said before, so that moving a slider does not say them again. */
const CACHE = join(root, 'temp/voice-cache');
const MODEL = join(root, 'temp/voice-model');

/** What can be done to one layer. Their names are in content/config/voices.json. */
const FX = {
  none: '', metal: 'flanger=depth=2:regen=50:speed=0.3', buzz: 'tremolo=f=80:d=0.7', crunch: 'acrusher=bits=6:samples=8:mix=0.7',
  growl: 'tremolo=f=32:d=0.6', wobble: '', speaker: 'highpass=f=450,lowpass=f=3800',
};

const ff = (args, input) => new Promise((yes, no) => {
  const p = spawn('ffmpeg', ['-v', 'error', ...args], { windowsHide: true }), out = [], err = [];
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => err.push(d));
  p.on('error', no); p.stdin.on('error', () => {});
  p.on('close', (code) => (code ? no(new Error(String(Buffer.concat(err)))) : yes(Buffer.concat(out))));
  p.stdin.end(input);
});
const floats = (b) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.byteLength & ~3)));
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const RAW = ['-f', 'f32le', '-ar', `${RATE}`];
const VOICE = /^[a-z]{2}_[a-z]+$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const num = (x, min, max) => Math.min(max, Math.max(min, Number(x) || 0));

const rawFile = (words, voice) =>
  join(CACHE, `${words.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}${createHash('sha1').update(words).digest('hex').slice(0, 6)}-${voice}.wav`);
let tts, queue = Promise.resolve();
/** Says it once and keeps it. One at a time, because each uses the whole processor. */
function say(words, voice) {
  const job = queue.then(async () => {
    const file = rawFile(words, voice);
    if (existsSync(file)) return file;
    tts ??= loadModel();
    mkdirSync(CACHE, { recursive: true });
    // Short words are over too soon to layer, so they are said slowly.
    await (await (await tts).generate(words, { voice, speed: words.length <= 5 ? 0.6 : 0.95 })).save(file);
    return file;
  });
  queue = job.catch(() => {});
  return job;
}
async function loadModel() {
  try {
    const { env } = await import('@huggingface/transformers');
    env.cacheDir = MODEL;
    const { KokoroTTS } = await import('kokoro-js');
    return await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  } catch (error) {
    // The next try starts again, because it may only have been the download.
    tts = undefined;
    throw error;
  }
}
const plain = new Map();
async function trimmed(words, voice) {
  const file = await say(words, voice);
  if (!plain.has(file)) {
    const all = floats(await ff(['-i', file, '-ac', '1', ...RAW, '-']));
    let a = 0, b = all.length - 1;
    while (a < b && Math.abs(all[a]) < 0.012) a++;
    while (b > a && Math.abs(all[b]) < 0.012) b--;
    plain.set(file, all.slice(Math.max(0, a - 200), b + 1500));
  }
  return plain.get(file);
}
function room(dry, seconds, shift) {
  const out = new Float32Array(dry.length);
  for (const ms of [29.7, 37.1, 41.1, 43.7, 53.3, 61.9]) {
    const d = Math.round(((ms + shift) / 1000) * RATE), g = 10 ** ((-3 * d) / RATE / seconds), buf = new Float32Array(d);
    let low = 0;
    for (let i = 0; i < dry.length; i++) { const y = buf[i % d]; low += 0.45 * (y - low); buf[i % d] = dry[i] + low * g; out[i] += y / 2; }
  }
  return out;
}
/**
 * One finished shout, as left and right. `version` of `versions` says how far away it sounds: the first has the least echo, the last
 * the most. With more than one line, they take turns.
 */
export async function mix(r, version, versions) {
  const lines = r.lines.map((line) => String(line).trim().slice(0, 60)).filter((line) => /[a-z0-9]/i.test(line));
  const layers = r.layers.filter((l) => VOICE.test(l.voice)).slice(0, 12);
  if (!lines.length || !layers.length) throw new Error('A voice needs words and a layer');
  const words = lines[version % lines.length];
  const share = versions > 1 ? version / (versions - 1) : 0.5;
  const between = ([least, most]) => least + (most - least) * share;
  const speed = num(r.speed, 0.4, 2.5);
  const plains = await Promise.all(layers.map((l) => trimmed(words, l.voice)));
  const lead = plains[0].length / num(layers[0].speed, 0.4, 2.5);
  const parts = await Promise.all(layers.map(async (l, i) => {
    const long = lead / speed / (i ? num(l.speed, 0.4, 2.5) : 1);
    const semis = num(l.pitch, -24, 24) + num(r.pitch, -24, 24);
    // Lifts the quiet end of a word: without it the L of "goal" is lost.
    const chain = ['acompressor=threshold=0.04:ratio=5:attack=4:release=50:makeup=3', `rubberband=pitch=${2 ** (semis / 12)}:tempo=${num(plains[i].length / long, 0.1, 8)}`, l.fx === 'wobble' ? '' : FX[l.fx]].filter(Boolean).join(',');
    const clean = floats(await ff([...RAW, '-ac', '1', '-i', '-', '-af', chain, '-ac', '1', ...RAW, '-'], bytes(plains[i])));
    const s = l.fx === 'wobble' ? wobble(clean) : clean;
    let sum = 0; for (const x of s) sum += x * x;
    const g = 0.16 / Math.sqrt(sum / s.length + 1e-9);
    // The first voice finishes the word alone, or the others cover its last letter.
    const drop = (at) => (i ? 1 - 0.7 * Math.min(1, Math.max(0, (at / s.length - 0.5) / 0.2)) : 1);
    return { s: s.map((x, at) => x * g * drop(at)), gain: num(l.gain, 0, 2), at: Math.round(num(l.late, 0, 1) * RATE), pan: num(l.pan, -1, 1) };
  }));
  const wordLong = Math.max(...parts.map((p) => p.s.length + p.at));
  const far = between(r.echo.map((x) => num(x, 0, 1)));
  const [echo, tail, grit, boom, clear, rise] = [far, num(r.tail, 0.1, 3) * (0.6 + 0.4 * share), num(r.grit, 0, 1), num(r.boom, 0, 1), num(r.clear, 0, 1), num(r.rise, -6, 6)];
  const stutter = Math.round(num(r.stutter, 0, 5)), repeats = Math.round(num(r.repeats, 0, 4));
  const bit = Math.round(0.11 * RATE), gapped = Math.round(0.135 * RATE), start = stutter * gapped;
  // Only the end of it comes back, when all of it has been said: over the words it would hide them.
  const last = lastWord(parts[0].s), again = Math.round(wordLong - last + 0.04 * RATE);
  // Other sounds of the game underneath, such as a real kick on the word "kick". `at` is how far into the words.
  const under = await Promise.all((r.under ?? []).slice(0, 6).map(async ({ file, at, gain }) => {
    if (!SLUG.test(file)) throw new Error('That sound has a strange name');
    return { s: floats(await ff(['-i', join(root, 'assets/audio', `${file}.ogg`), '-ac', '1', ...RAW, '-'])), at: start + Math.round(num(at, 0, 1) * wordLong), gain: num(gain, 0, 2) };
  }));
  const n = start + wordLong + repeats * again + Math.round((echo ? tail : 0.08) * RATE);
  const sides = [0, 1].map((c) => {
    const word = new Float32Array(wordLong);
    for (const p of parts) { const g = p.gain * Math.SQRT2 * Math.cos(((c ? 1 - p.pan : 1 + p.pan) * Math.PI) / 4); for (let i = 0; i < p.s.length; i++) word[p.at + i] += p.s[i] * g; }
    const said = rise ? glide(word, rise) : word;
    // What comes back from the far stand has lost its brightness.
    const back = [said];
    while (back.length <= repeats) back.push(dull(back.at(-1)));
    const side = new Float32Array(n);
    for (let k = 0; k < stutter; k++) for (let i = 0; i < bit; i++) side[k * gapped + i] += said[i] * Math.min(1, (bit - i) / 500);
    for (let k = 0; k <= repeats; k++) for (let i = 0; i < said.length && start + k * again + i < n; i++) side[start + k * again + i] += (k && i < last ? 0 : back[k][i] * Math.min(1, k ? (i - last) / 400 : 1)) * 0.38 ** k;
    if (grit) for (let i = 0; i < n; i++) side[i] = Math.tanh(side[i] * (1 + grit * 7)) / (1 + grit * 2.5);
    for (const { s, at, gain } of under) for (let i = 0; i < s.length && at + i < n; i++) side[at + i] += s[i] * gain;
    const wet = echo ? room(side, tail, c * 1.3) : null;
    let phase = 0, loud = 0;
    return side.map((x, i) => {
      loud = Math.max(Math.abs(x), loud * 0.9997);
      let y = x;
      // The echo waits until the word is over, or it covers it.
      if (wet) y += wet[i] * echo * (1 - 0.75 * Math.min(1, loud * 4));
      const t = (i - start) / RATE;
      if (boom && t >= 0) { phase += (2 * Math.PI * (45 + 90 * Math.exp(-t * 14))) / RATE; y += Math.sin(phase) * Math.exp(-t * 6) * boom * 0.45; }
      return y;
    });
  });
  const both = new Float32Array(n * 2);
  sides.forEach((s, c) => s.forEach((x, i) => (both[i * 2 + c] = x)));
  const eq = `highpass=f=35,equalizer=f=350:t=q:w=1:g=${-2 * clear},equalizer=f=3000:t=q:w=0.8:g=${9 * clear},treble=f=6500:g=${4 * clear}`;
  const done = floats(await ff([...RAW, '-ac', '2', '-i', '-', '-af', eq, ...RAW, '-ac', '2', '-'], bytes(both)));
  const out = [0, 1].map((c) => Float32Array.from({ length: done.length / 2 }, (_, i) => done[i * 2 + c]));
  return fade(level(fade(out, 0.002, 0.1)), 0.002, 0.1);
}
/** Where the last word begins: the quietest moment somewhere in the middle. */
function lastWord(s) {
  const size = Math.round(0.02 * RATE);
  let best = 0, quiet = Infinity;
  for (let at = Math.round(s.length * 0.35); at < s.length * 0.7; at += size) {
    let sum = 0;
    for (let i = at; i < at + size; i++) sum += (s[i] ?? 0) ** 2;
    if (sum < quiet) [quiet, best] = [sum, at];
  }
  return best;
}
/** A soft lowpass. */
function dull(s) {
  let low = 0;
  return s.map((x) => (low += 0.22 * (x - low)));
}
/** Our own, because ffmpeg's vibrato gives garbage about one time in twelve. */
function wobble(s) {
  return s.map((_, i) => {
    const at = Math.max(0, i - 0.0015 * RATE * (1 + Math.sin((2 * Math.PI * 7 * i) / RATE))), k = Math.floor(at), f = at - k;
    return s[k] * (1 - f) + (s[k + 1] ?? 0) * f;
  });
}
/** Slides up (or down) in pitch towards the end, like somebody getting excited. */
function glide(s, semis) {
  const out = []; let at = 0;
  while (at < s.length - 1) { const i = Math.floor(at), f = at - i; out.push(s[i] * (1 - f) + s[i + 1] * f); at += 2 ** ((semis * (at / s.length - 0.3)) / 12); }
  return Float32Array.from(out);
}
/** As an ogg file, ready for assets/audio/. */
export async function ogg(sides) {
  const both = new Float32Array(sides[0].length * 2);
  sides.forEach((s, c) => s.forEach((x, i) => (both[i * 2 + c] = x)));
  return ff([...RAW, '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '4', '-map_metadata', '-1', '-f', 'ogg', '-'], bytes(both));
}
