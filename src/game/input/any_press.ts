import type { Input } from './input.ts';

/** A press of anything at all, by anybody, to skip something. The match may not hear of it: call `input.startFresh()` when there was one. */
export function createAnyPress(input: Input) {
  /** Only presses after this count: not the one that began it, nor the one that ended a pause. */
  let listensFrom: number | undefined;
  /** The input only knows the keys of the game, and she may well press Enter, or tap the picture. */
  let pressedAt = -Infinity;
  let deaf: AbortController | undefined;

  function stop(): void {
    deaf?.abort();
    deaf = undefined;
  }

  return {
    start(): void {
      stop();
      listensFrom = undefined;
      deaf = new AbortController();
      const { signal } = deaf;
      window.addEventListener('keydown', ({ repeat, ctrlKey, altKey, metaKey }) => {
        if (!repeat && !ctrlKey && !altKey && !metaKey) pressedAt = performance.now();
      }, { signal });
      window.addEventListener('pointerdown', ({ target }) => {
        // Those have something of their own to do.
        if (!(target instanceof Element && target.closest('button'))) pressedAt = performance.now();
      }, { signal });
    },
    /** Once a picture, between `start` and `stop`. `seconds` is 0 while paused, and then nothing counts. */
    came(seconds: number): boolean {
      if (seconds === 0) listensFrom = undefined;
      else listensFrom ??= performance.now();
      return listensFrom !== undefined && Math.max(input.pressedAt(), pressedAt) > listensFrom;
    },
    stop,
  };
}
