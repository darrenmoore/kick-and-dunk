import type { Sound } from '../../content/sound.ts';

/** Any of the files except the one heard last, so a run of kicks does not sound like a machine. */
export function pickFile(files: readonly string[], last: string | undefined, chance: number): string {
  const others = files.length > 1 ? files.filter((file) => file !== last) : files;
  return others[Math.min(others.length - 1, Math.floor(chance * others.length))]!;
}

/** How fast to play it: 1 as recorded, 2 an octave higher. `step` is how far into a combo we are. */
export function playbackRate(sound: Pick<Sound, 'pitch' | 'vary' | 'climb'>, step: number, chance: number): number {
  // Past an octave and a half a chime turns into a squeak, so a very long combo stays on the top note.
  const climbed = Math.min(18, sound.climb * step);
  return 2 ** ((sound.pitch + climbed + (chance * 2 - 1) * sound.vary) / 12);
}
