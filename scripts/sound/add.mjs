// Turns any recording into a game sound: trims it, sets its loudness and saves assets/audio/<name>.ogg.
//   node scripts/sound/add.mjs <recording> <name> [--from=<s>] [--to=<s>] [--fade-in=<s>] [--fade-out=<s>]
//     --stereo       keep left and right (crowds and music)
//     --with=<file>  add another sound on top, such as a boom under a real kick
//     --loop=<s>     blend this many seconds of the end into the start, so it can go round for ever
import { fade, level, makeLoop, readSound, writeSound } from './files.mjs';

const args = process.argv.slice(2);
const [file, name] = args.filter((arg) => !arg.startsWith('--'));
const option = (key) => args.find((arg) => arg.startsWith(`--${key}=`))?.slice(key.length + 3);
const number = (key) => (option(key) === undefined ? undefined : Number(option(key)));
if (!file || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name ?? '')) {
  console.error('Usage: node scripts/sound/add.mjs <recording> <name-in-lower-case> [--from=0.5] [--to=2]');
  process.exit(1);
}

const cut = readSound(file, { from: number('from'), to: number('to'), channels: args.includes('--stereo') ? 2 : 1 });
const loop = number('loop');
const shaped = loop ? makeLoop(cut, loop) : fade(cut, number('fade-in') ?? 0.003, number('fade-out') ?? 0.03);
const other = option('with');
if (other) {
  // Both to the same loudness first, so neither drowns the other.
  const layers = [level(shaped), level(readSound(other, { channels: shaped.length }))];
  const length = Math.max(...layers.map(([first]) => first.length));
  const mixed = shaped.map((_, c) => Float32Array.from({ length }, (_, i) => layers.reduce((sum, layer) => sum + (layer[c][i] ?? 0), 0)));
  writeSound(name, level(mixed));
} else {
  writeSound(name, level(shaped));
}
