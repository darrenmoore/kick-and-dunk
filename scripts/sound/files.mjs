// Reading, levelling and writing sound files. Needs ffmpeg on this computer; the game itself does not.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { RATE } from './level.mjs';

export { fade, level, RATE } from './level.mjs';

const OUT = resolve(import.meta.dirname, '../../assets/audio');

function ffmpeg(args, input) {
  const { status, stdout, stderr, error } = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 2 ** 30 });
  if (error) throw new Error('ffmpeg is not installed, or is not on the PATH');
  if (status !== 0) throw new Error(String(stderr));
  return stdout;
}

/** One Float32Array per channel. */
export function readSound(file, { from = 0, to, channels = 1 } = {}) {
  const raw = ffmpeg(['-i', file, '-ac', `${channels}`, '-ar', `${RATE}`, '-f', 'f32le', '-']);
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  // Cut here and not by ffmpeg, which can be some milliseconds out: enough to trip up a loop.
  const start = Math.round(from * RATE);
  const end = Math.min(all.length / channels, to === undefined ? Infinity : Math.round(to * RATE));
  return Array.from({ length: channels }, (_, c) =>
    Float32Array.from({ length: end - start }, (_, i) => all[(start + i) * channels + c]));
}

/** Blends the last `overlap` seconds into the first ones, so the end runs straight into the start. */
export function makeLoop(channels, overlap) {
  const n = Math.round(overlap * RATE);
  return channels.map((samples) => {
    const loop = samples.slice(n);
    for (let i = 0; i < n; i++) {
      const turn = ((i + 0.5) / n) * (Math.PI / 2);
      const at = loop.length - n + i;
      loop[at] = loop[at] * Math.cos(turn) + samples[i] * Math.sin(turn);
    }
    return loop;
  });
}

export function writeSound(name, channels) {
  mkdirSync(OUT, { recursive: true });
  const all = new Float32Array(channels[0].length * channels.length);
  channels.forEach((samples, c) => samples.forEach((sample, i) => (all[i * channels.length + c] = sample)));
  const file = resolve(OUT, `${name}.ogg`);
  ffmpeg(['-f', 'f32le', '-ar', `${RATE}`, '-ac', `${channels.length}`, '-i', '-', '-c:a', 'libvorbis', '-q:a', '4',
    '-map_metadata', '-1', '-y', file], Buffer.from(all.buffer));
  console.log(`assets/audio/${name}.ogg  ${(channels[0].length / RATE).toFixed(2)} s`);
}
