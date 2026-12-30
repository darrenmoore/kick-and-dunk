import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { parseSound, soundUrl } from '../../src/content/sound.ts';
import { savedSounds } from '../../src/content/sound_files.ts';
import { pickFile, playbackRate } from '../../src/presentation/audio/variation.ts';

const raw = import.meta.glob('../../content/audio/*.json', { eager: true, import: 'default' });
const saved = savedSounds();
const smallest = {
  version: 1, id: 'splat', name: 'Splat', when: 'Something splats', group: 'Ball', channel: 'effects',
  takes: [{ name: 'Wet', files: ['splat-1'] }],
};

describe('sound files', () => {
  it.each(Object.entries(raw))('%s is a sound, saved under its own id', (path, file) => {
    expect(path).toContain(`/${parseSound(file).id}.json`);
  });

  // The family's voices are kept out of git, so a fresh copy of the repo does not have them.
  it('only use recordings that are in assets/audio, apart from the family\'s voices', () => {
    const files = saved.flatMap(({ takes }) => takes.flatMap((take) => take.files));
    expect(files.filter((file) => !file.startsWith('voice-') && !existsSync(`assets${soundUrl(file)}`))).toEqual([]);
  });

  it('have every track in the list of tracks, or the tool could not show it', () => {
    const listed = cfg('audio.tracks').map(({ file }) => file).sort();
    expect(listed).toEqual(readdirSync('assets/audio').filter((file) => file.startsWith('music-')).map((file) => file.replace('.ogg', '')).sort());
    const played = saved.filter(({ channel, loop }) => channel === 'music' && loop).flatMap(({ takes }) => takes.flatMap(({ files }) => files));
    expect(played.filter((file) => !listed.includes(file))).toEqual([]);
  });

  it('only bring along sounds that exist', () => {
    const ids = saved.map(({ id }) => id);
    expect(saved.flatMap(({ also }) => also).filter((id) => !ids.includes(id))).toEqual([]);
  });

  it('need no more than a name and a recording, and start out plain', () => {
    expect(parseSound(smallest)).toMatchObject({ take: 0, volume: 1, pitch: 0, vary: 0, loop: false, duck: 0, also: [] });
  });

  it('can wait for someone to record them', () => {
    expect(parseSound({ ...smallest, takes: [{ name: 'Our own', files: [] }] }).takes[0]?.files).toEqual([]);
  });

  it.each([
    ['channel', { channel: 'loud' }],
    ['group', { group: 'Dinosaurs' }],
    ['take', { take: 1 }],
    ['take files', { loop: true, takes: [{ name: 'Wet', files: [] }] }],
    ['take files', { takes: [{ name: 'Wet', files: ['../secret.wav'] }] }],
    ['volume', { volume: 40 }],
    ['loop', { loop: 'yes' }],
  ])('are refused, naming the problem: %s', (problem, change) => {
    expect(() => parseSound({ ...smallest, ...change })).toThrow(problem);
  });
});

it('says in CREDITS.md where every recording came from', () => {
  const listed = [...readFileSync('assets/CREDITS.md', 'utf8').matchAll(/`([a-z0-9-]+\*?)`/g)].map(([, name = '']) => name);
  const missing = readdirSync('assets/audio').map((file) => file.replace(/\.(ogg|wav)$/, '')).filter((file) =>
    !listed.some((name) => (name.endsWith('*') ? file.startsWith(name.slice(0, -1)) : file === name)));
  expect(missing).toEqual([]);
});

describe('no two kicks alike', () => {
  it('never plays the same recording twice running', () => {
    const files = ['a', 'b', 'c'];
    for (const last of files) {
      for (const chance of [0, 0.3, 0.6, 0.999, 1]) expect(pickFile(files, last, chance)).not.toBe(last);
    }
  });

  it('plays the only recording again when there is just one', () => {
    expect(pickFile(['a'], 'a', 0.5)).toBe('a');
  });

  it('goes up with a combo, an octave for twelve semitones, and stops before it squeaks', () => {
    const chime = { pitch: 0, vary: 0, climb: 2 };
    expect(playbackRate(chime, 0, 0.5)).toBe(1);
    expect(playbackRate(chime, 6, 0.5)).toBeCloseTo(2);
    expect(playbackRate(chime, 500, 0.5)).toBeLessThan(3);
  });

  it('wanders no further than it is told to', () => {
    const kick = { pitch: 0, vary: 1, climb: 0 };
    expect(playbackRate(kick, 0, 0)).toBeCloseTo(2 ** (-1 / 12));
    expect(playbackRate(kick, 0, 1)).toBeCloseTo(2 ** (1 / 12));
  });
});
