// Writes down what a speech recogniser hears in the voices of the stadium. Rough, but it finds a voice that has lost its words.
//   node scripts/voice/hear.mjs              all of them
//   node scripts/voice/hear.mjs goal title   only these
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { env, pipeline } from '@huggingface/transformers';

const root = resolve(import.meta.dirname, '../..');
env.cacheDir = resolve(root, 'temp/voice-model');
const hear = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', { dtype: 'q8' });
const wanted = process.argv.slice(2);
const dir = resolve(root, 'assets/audio');
for (const file of readdirSync(dir).filter((name) => /^say-/.test(name))) {
  if (wanted.length && !wanted.some((id) => file.startsWith(`say-${id}-`))) continue;
  const { stdout } = spawnSync('ffmpeg', ['-v', 'error', '-i', resolve(dir, file), '-af', 'apad=pad_dur=0.4,adelay=300', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 2 ** 27 });
  const sound = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
  const { text } = await hear(sound, { max_new_tokens: 16 });
  console.log(file.padEnd(26), `${(sound.length / 16000 - 0.7).toFixed(1)} s  ${text.trim()}`);
}
