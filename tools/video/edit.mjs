// npm run video -- cut [name]   Puts the clips, the words, the sounds and the music together, into docs/marketing/videos/<date and time>-<name>.mp4
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { CLIPS, VIDEOS, WORK } from './places.mjs';
import { FPS } from './recorder.mjs';
import { BAR, bars, cuts, extras, music } from './film.mjs';

const RATE = 48_000;
/** A sound goes on a little under the next picture, or every cut would chop one off. */
const TAIL = 0.4;
const LOUDNESS = -14;
/** `--quick` is small and fast, for looking at. */
const quick = process.argv.includes('--quick');
const name = process.argv.slice(2).find((word) => !word.startsWith('--')) ?? 'kick-and-dunk-trailer';
const total = Math.round(bars * BAR * FPS);

const inputs = ['-i', `${CLIPS}/overlay.mov`, '-i', music.file];
const filters = [];
let at = 0;
cuts.forEach(({ clip, from, bars: long, volume }, i) => {
  for (const kind of ['mp4', 'wav']) if (!existsSync(`${CLIPS}/${clip}.${kind}`)) throw new Error(`${clip}.${kind} is missing: npm run video -- film ${clip}`);
  const [start, end] = [at, at + long].map((bar) => Math.round(bar * BAR * FPS));
  const first = Math.round(from * FPS);
  const has = Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', `${CLIPS}/${clip}.mp4`]).toString().trim().replace(',', ''));
  if (first + end - start > has) throw new Error(`${clip} is ${(has / FPS).toFixed(2)} s long, and the film wants it up to ${((first + end - start) / FPS).toFixed(2)} s`);
  const n = 2 + i * 2;
  inputs.push('-i', `${CLIPS}/${clip}.mp4`, '-i', `${CLIPS}/${clip}.wav`);
  filters.push(`[${n}:v]trim=start_frame=${first}:end_frame=${first + end - start},setpts=PTS-STARTPTS[v${i}]`);
  const seconds = (end - start) / FPS;
  // Only the title is allowed to be: a match without a sound is a mistake of ours, and easily missed.
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(first / FPS), '-t', String(seconds), '-i', `${CLIPS}/${clip}.wav`, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  if (/max_volume: (-inf|-9\d)/.test(stderr) && clip !== 'd-title') console.warn(`${clip} has no sound where the film uses it`);
  const tail = Math.min(TAIL, Math.max(0, (has - first) / FPS - seconds));
  filters.push(`[${n + 1}:a]atrim=start=${first / FPS}:duration=${seconds + tail},asetpts=PTS-STARTPTS,volume=${volume},afade=t=in:d=0.02${tail > 0.02 ? `,afade=t=out:st=${seconds}:d=${tail}` : ''},adelay=${Math.round((start / FPS) * RATE)}S:all=1[a${i}]`);
  at += long;
});
const seconds = total / FPS;
/** Seconds of the tune before it can be heard properly. */
const opens = (music.opens - music.begins) * BAR;
const all = cuts.map((_, i) => i);
extras.forEach(({ file, at: when, volume }, i) => {
  inputs.push('-i', file);
  filters.push(`[${2 + cuts.length * 2 + i}:a]aresample=${RATE},aformat=channel_layouts=stereo,volume=${volume},adelay=${Math.round(when * RATE)}S:all=1[x${i}]`);
});
filters.push(
  `${all.map((i) => `[v${i}]`).join('')}concat=n=${cuts.length}:v=1:a=0[film]`,
  `[film][0:v]overlay=format=auto:eof_action=pass,fade=t=out:st=${seconds - 0.7}:d=0.7${quick ? ',scale=960:-2' : ''},format=yuv420p[picture]`,
  `${all.map((i) => `[a${i}]`).join('')}${extras.map((_, i) => `[x${i}]`).join('')}amix=inputs=${cuts.length + extras.length}:normalize=0:duration=longest,apad,atrim=duration=${seconds}[game]`,
  // Muffled and soft while the first match is played, and then all of it. Both are the same tune at the same place, so one goes over into the other on the beat.
  `[1:a]aresample=${RATE},aformat=channel_layouts=stereo,asplit[a][b]`,
  `[a]lowpass=f=420,lowpass=f=420,volume=${music.soft * 2},afade=t=in:d=${BAR},afade=t=out:st=${opens - 0.03}:d=0.06[far]`,
  `[b]volume=${music.volume},afade=t=in:st=${opens - 0.03}:d=0.06[near]`,
  `[far][near]amix=inputs=2:normalize=0,adelay=${Math.round(music.begins * BAR * RATE)}S:all=1,apad,atrim=duration=${seconds}[under]`,
  `[under][game]amix=inputs=2:normalize=0,afade=t=in:d=0.05,afade=t=out:st=${seconds - 1.2}:d=1.2[sound]`,
);

const now = new Date();
const two = (n) => String(n).padStart(2, '0');
const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
mkdirSync(VIDEOS, { recursive: true });
const out = quick ? `${WORK}/quick.mp4` : `${VIDEOS}/${stamp}-${name}.mp4`;
// Not an mkv: that rounds the time of each picture to a thousandth, and the film is then not quite 60 a second.
const rough = `${WORK}/rough.mov`;
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[picture]', '-map', '[sound]', '-r', String(FPS),
  '-c:v', 'libx264', '-preset', quick ? 'veryfast' : 'medium', '-crf', quick ? '26' : '23', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:a', 'pcm_f32le', '-frames:v', String(total), rough], { stdio: ['ignore', 'inherit', 'inherit'] });
// As loud as videos usually are. One volume for the whole film, because `loudnorm` by itself turns the quiet parts up and the logo down.
const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', rough, '-map', '0:a', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
const loud = Number(/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(stderr)?.[1]);
if (!Number.isFinite(loud)) throw new Error('How loud it is could not be measured');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', rough, '-c:v', 'copy', '-af', `volume=${(LOUDNESS - loud).toFixed(2)}dB,alimiter=limit=0.8:level=0:attack=3:release=80`,
  '-ar', String(RATE), '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], { stdio: ['ignore', 'inherit', 'inherit'] });
rmSync(rough);
console.log(`${out}: ${seconds.toFixed(1)} s, ${(statSync(out).size / 1e6).toFixed(0)} MB`);
