import { savedSounds } from '../content/sound_files.ts';
import { type Audio, createAudio } from '../presentation/audio/audio.ts';
import { createVolumes } from '../presentation/audio/volumes.ts';

export const volumes = createVolumes();

let audio: Audio | undefined;

/**
 * The one Audio for the whole game. Made when it is first needed, because browsers complain about sound that
 * is set up before the first click or key.
 */
export function gameAudio(): Audio {
  audio ??= createAudio(savedSounds(), volumes);
  return audio;
}
