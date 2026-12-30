import type { Input } from './input.ts';

/** Louder, a bigger window: for the computer and not for the game. */
const FOR_THE_COMPUTER = /^(F\d+|(Audio|Media|Launch|Browser|Brightness).*)$/;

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
      window.addEventListener('keydown', ({ key, repeat, ctrlKey, altKey, metaKey }) => {
        if (!repeat && !FOR_THE_COMPUTER.test(key) && !ctrlKey && !altKey && !metaKey) pressedAt = performance.now();
      }, { signal });
      window.addEventListener('pointerdown', ({ target }) => {
        // Those have something of their own to do.
        if (!(target instanceof Element && target.closest('button, .tuning'))) pressedAt = performance.now();
      }, { signal });
    },
    /** True once for each press. Ask once a picture, between `start` and `stop`. `seconds` is 0 while paused, and then nothing counts. */
    came(seconds: number): boolean {
      if (seconds === 0) listensFrom = undefined;
      else listensFrom ??= performance.now();
      const last = Math.max(input.pressedAt(), pressedAt);
      if (listensFrom === undefined || last <= listensFrom) return false;
      listensFrom = last;
      return true;
    },
    stop,
  };
}
