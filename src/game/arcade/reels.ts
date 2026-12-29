import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import { isCalm } from '../../presentation/library/lettering.ts';

/** Pictures between the first and the last of a reel, for each second that it turns. */
const EACH_SECOND = 17;

export interface ReelSetup {
  /** Every picture that can go by, as SVG, and the one that it stops at. */
  all: readonly string[];
  last: string;
  /** For a picture drawn in a team's colour. */
  colors?: readonly string[];
  lastColor?: string;
}

/**
 * A fruit machine with one reel for each of `setups`, in the middle of `root`. They stop one after the other, from left to right. What goes by is
 * only for show: what comes out has been decided before.
 */
export function spinReels(root: HTMLElement, setups: readonly ReelSetup[], { onStop, onTick }: { onStop(i: number): void; onTick(): void }) {
  const machine = el('div', { className: 'machine', ariaHidden: 'true' });
  const { stops, each } = cfg('arcade.spin');
  const secondsOf = (i: number) => stops[i] ?? (stops.at(-1) ?? 1) + 0.4 * (i + 1 - stops.length);
  const cell = (inside: string, color?: string) => {
    const made = el('span', { innerHTML: inside });
    if (color) made.style.setProperty('--team', color);
    return made;
  };
  let isGone = false;
  const strips = setups.map(({ all, last, colors, lastColor }, i) => {
    const many = isCalm() ? 0 : Math.round(secondsOf(i) * EACH_SECOND);
    const passing = Array.from({ length: many }, (_, k) => cell(all[(k + i * 2) % all.length] ?? last, colors?.[(k + i * 2) % all.length]));
    // One more on top, for the moment that it goes a little too far.
    const strip = el('div', { className: 'strip' }, cell(all[0] ?? last, colors?.[0]), cell(last, lastColor), ...passing);
    machine.append(el('div', { className: 'reel' }, strip));
    return { strip, many };
  });
  root.append(machine);
  const ticking = setInterval(onTick, each);

  const done = Promise.all(strips.map(async ({ strip, many }, i) => {
    const share = 100 / (many + 2);
    const at = (picture: number) => ({ transform: `translateY(${-picture * share}%)` });
    const move = strip.animate(many
      ? [{ ...at(many + 1), easing: 'cubic-bezier(.3, .55, .55, 1)' }, { ...at(0.72), offset: 0.88, easing: 'ease-in-out' }, at(1)]
      : [at(1), at(1)], { duration: secondsOf(i) * 1000, fill: 'both' });
    try {
      await move.finished;
    } catch {
      // Taken away in the middle of it.
      return;
    }
    if (isGone) return;
    strip.parentElement?.classList.add('stopped');
    if (i === strips.length - 1) clearInterval(ticking);
    onStop(i);
  }));

  return {
    /** All of them stand still. */
    done,
    /** The machine folds away, or is gone at once. */
    async putAway(atOnce = false) {
      isGone = true;
      clearInterval(ticking);
      if (!atOnce && !isCalm()) {
        try {
          await machine.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(6em) scale(0.3)', opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'both' }).finished;
        } catch {
          // The page went first.
        }
      }
      machine.remove();
    },
  };
}
