import { cfg } from '../../content/config.ts';
import { CHANNELS, type Channel } from '../../content/sound.ts';

export type VolumeName = 'everything' | Channel;
/** `musicOff` leaves how loud the music was alone, for when it is switched on again. */
export type Volumes = Record<VolumeName, number> & { muted: boolean; musicOff: boolean };

const KEY = 'kick-and-dunk.volumes';
const NAMES: readonly VolumeName[] = ['everything', ...CHANNELS];

function remembered(): Volumes {
  const volumes: Volumes = { ...cfg('audio.volumes'), muted: false, musicOff: false };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return volumes;
    const fields: Record<string, unknown> = { ...saved };
    for (const name of NAMES) {
      const value = fields[name];
      if (typeof value === 'number' && value >= 0 && value <= 1) volumes[name] = value;
    }
    volumes.muted = fields.muted === true;
    volumes.musicOff = fields.musicOff === true;
  } catch (error) {
    console.warn('The volumes from last time would not load:', error);
  }
  return volumes;
}

/** How loud this computer likes it. The game and the tools share it; it is never saved in content/. */
export function createVolumes() {
  let volumes = remembered();
  const listeners = new Set<() => void>();
  return {
    get: (): Readonly<Volumes> => volumes,
    set(change: Partial<Volumes>) {
      volumes = { ...volumes, ...change };
      try {
        localStorage.setItem(KEY, JSON.stringify(volumes));
      } catch (error) {
        console.warn('The volumes could not be remembered:', error);
      }
      for (const listener of listeners) listener();
    },
    onChange(listener: () => void) {
      listeners.add(listener);
    },
  };
}
export type VolumeStore = ReturnType<typeof createVolumes>;
