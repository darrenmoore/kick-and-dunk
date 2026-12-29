export interface Stepper {
  /**
   * Call once a frame with the seconds since the last one. `steps` is how many whole steps to take now,
   * and `between` how far it then is from the last step to the next, from 0 to 1, for drawing smoothly.
   */
  advance(seconds: number): { steps: number; between: number };
}

/** Longer than this between frames is a stall, such as a hidden tab. Catching up would only stall it again. */
const LONGEST_FRAME = 0.1;
// Keeps a frame of exactly one step from being rounded down to none.
const ROUNDING = 1e-9;

export function createStepper(stepsPerSecond: number): Stepper {
  let owed = 0;
  return {
    advance(seconds) {
      owed += Math.min(Math.max(seconds, 0), LONGEST_FRAME) * stepsPerSecond;
      const steps = Math.floor(owed + ROUNDING);
      owed = Math.max(0, owed - steps);
      return { steps, between: owed };
    },
  };
}
