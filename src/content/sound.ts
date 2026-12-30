import { checksFor } from './check.ts';
import { cfg } from './config.ts';

export const CHANNELS = ['music', 'effects', 'crowd'] as const;
/** Each one has its own volume slider. */
export type Channel = (typeof CHANNELS)[number];

/**
 * One of the ways a sound can go. Several files are the same thing recorded again, so it never repeats
 * itself; for music they are different tracks, and each start picks another. None at all is a shout nobody has recorded yet: silence.
 */
export interface Take { name: string; files: string[] }

/** The sound for one moment in the game. The id is what the game asks for: `audio.play('kick')`. */
export interface Sound {
  version: 1;
  id: string;
  name: string;
  /** When it is heard, for the tool. */
  when: string;
  /** The heading it is under in the tool. */
  group: string;
  channel: Channel;
  takes: Take[];
  /** Which take the game uses, counted from 0. */
  take: number;
  volume: number;
  /** Semitones up or down. */
  pitch: number;
  /** Up to this many semitones off, by chance, each time. */
  vary: number;
  /** Semitones higher for each step of a combo. */
  climb: number;
  /** Goes round until it is stopped. */
  loop: boolean;
  /** Seconds the music stays quieter to make room for it. */
  duck: number;
  /** Seconds before it starts, to let something else be heard first. */
  wait: number;
  /** Asked for again within this many seconds, it is left out. */
  gap: number;
  /** How many of it can be heard at once. */
  most: number;
  /** Sounds that always come with it, by id. */
  also: string[];
}

const RECORDING = /^[a-z0-9]+(-[a-z0-9]+)*(\.wav)?$/;
/** Where the browser finds a recording. Only the ones made in the tool say `.wav`; the rest are ogg. */
export const soundUrl = (file: string) => `/audio/${file.endsWith('.wav') ? file : `${file}.ogg`}`;

export function parseSound(value: unknown): Sound {
  const { fail, object, list, name, slug, within } = checksFor('Sound');
  const limits = cfg('audio.limits');
  const file = object(value, 'file');
  if (file.version !== 1) fail('version', '1');

  const takes = list(file.takes, 'takes').map((entry): Take => {
    const take = object(entry, 'take');
    const files = list(take.files, 'take files').map((each) =>
      typeof each === 'string' && RECORDING.test(each) ? each : fail('take files', 'names of recordings'));
    if (!files.length && file.loop) fail('take files', 'at least one file');
    return { name: name(take.name, 'take name', limits.nameLength), files };
  });
  const take = within(file.take ?? 0, 'take', { min: 0, max: takes.length });
  if (!takes[take]) fail('take', 'the number of one of its takes, from 0');
  const channel = CHANNELS.find((each) => each === file.channel) ?? fail('channel', CHANNELS.join(' or '));
  const group = cfg('audio.groups').find((each) => each === file.group) ?? fail('group', 'one of the groups in audio.json');
  if (file.loop !== undefined && typeof file.loop !== 'boolean') fail('loop', 'true or false');

  return {
    version: 1,
    id: slug(file.id, 'id'),
    name: name(file.name, 'name', limits.nameLength),
    when: name(file.when, 'when', limits.whenLength),
    group,
    channel,
    takes,
    take,
    volume: within(file.volume ?? 1, 'volume', limits.volume),
    pitch: within(file.pitch ?? 0, 'pitch', limits.pitch),
    vary: within(file.vary ?? 0, 'vary', limits.vary),
    climb: within(file.climb ?? 0, 'climb', limits.climb),
    loop: file.loop === true,
    duck: within(file.duck ?? 0, 'duck', limits.duck),
    wait: within(file.wait ?? 0, 'wait', limits.wait),
    gap: within(file.gap ?? 0.04, 'gap', limits.gap),
    most: within(file.most ?? 3, 'most', limits.most),
    also: list(file.also ?? [], 'also').map((id) => slug(id, 'also')),
  };
}
