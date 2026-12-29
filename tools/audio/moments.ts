import type { Audio, PlayOptions } from '../../src/presentation/audio/audio.ts';

interface Beat extends PlayOptions {
  at: number;
  play?: string;
  /** Where the Hype bar has got to. */
  hype?: number;
}

/** Little stories from a match, to hear how the sounds go together. Add one here and it gets a button. */
const MOMENTS: Record<string, readonly Beat[]> = {
  'Super goal!': [
    { at: 0, hype: 0.1, play: 'pass' },
    { at: 0.5, play: 'bounce' },
    { at: 0.9, play: 'dodge' }, { at: 1.05, play: 'combo', step: 0, hype: 0.35 },
    { at: 1.7, play: 'flick' }, { at: 1.95, play: 'combo', step: 1, hype: 0.55 },
    { at: 2.6, play: 'dodge' }, { at: 2.75, play: 'combo', step: 2, hype: 0.75 },
    { at: 3.3, play: 'jump' }, { at: 3.5, play: 'combo', step: 3, hype: 1 },
    { at: 3.9, play: 'hype-full' },
    { at: 5.1, play: 'charge' },
    { at: 6.35, play: 'rocket-kick' },
    { at: 6.95, play: 'goal-net' }, { at: 7.05, play: 'goal' },
    { at: 8.5, hype: 0 },
  ],
  'Mega dunk!': [
    { at: 0, hype: 0.8, play: 'bounce' }, { at: 0.35, play: 'bounce' }, { at: 0.7, play: 'bounce' },
    { at: 0.95, play: 'dodge' }, { at: 1.1, play: 'combo', step: 4, hype: 1 },
    { at: 1.5, play: 'hype-full' },
    { at: 2.5, play: 'jump' }, { at: 2.6, play: 'charge' },
    { at: 3.85, play: 'mega-dunk' },
    { at: 4.3, play: 'swish' }, { at: 4.6, play: 'hoop' },
    { at: 5.5, hype: 0 },
  ],
  'Three dodges!': [
    { at: 0.5, play: 'close-call', step: 0, strength: 0.7, hype: 0.3 }, { at: 0.5, play: 'crowd-wow', strength: 0 },
    { at: 2.1, play: 'close-call', step: 1, strength: 0.9, hype: 0.6 }, { at: 2.1, play: 'crowd-wow', strength: 0.9 },
    { at: 3.8, play: 'close-call-great', hype: 1 }, { at: 3.8, play: 'crowd-wow-big' },
    { at: 6, play: 'crowd-gasp' }, { at: 7, play: 'crowd-ohh' },
    { at: 8.5, play: 'crowd-aww', hype: 0 },
  ],
  'So close!': [
    { at: 0, hype: 0.3, play: 'bounce' }, { at: 0.4, play: 'bounce' },
    { at: 0.9, play: 'kick', strength: 1 },
    { at: 1.6, play: 'rim' }, { at: 1.7, play: 'crowd-oooh' },
    { at: 2.3, play: 'bounce', strength: 0.7 }, { at: 2.7, play: 'bounce', strength: 0.4 }, { at: 2.95, play: 'bounce', strength: 0.2 },
    { at: 3.3, play: 'stumble' },
  ],
};
export const momentNames = Object.keys(MOMENTS);

export function createMoments(audio: Audio, { onHype, onSound, onChange }: {
  onHype(hype: number): void;
  onSound(id: string): void;
  onChange(running: string | undefined): void;
}) {
  let timers: number[] = [];

  function stop() {
    timers.forEach((timer) => clearTimeout(timer));
    timers = [];
    onChange(undefined);
  }

  return {
    stop,
    run(name: string) {
      stop();
      const beats = MOMENTS[name] ?? [];
      onChange(name);
      timers = beats.map(({ at, play, hype, ...options }) =>
        window.setTimeout(() => {
          if (hype !== undefined) onHype(hype);
          if (play) {
            audio.play(play, options);
            onSound(play);
          }
        }, at * 1000));
      timers.push(window.setTimeout(stop, ((beats.at(-1)?.at ?? 0) + 1) * 1000));
    },
  };
}
