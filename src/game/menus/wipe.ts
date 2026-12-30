import { el } from '../../../tools/shared/dom.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { createLogoBalls } from './logo.ts';
import './wipe.css';

/** Nothing moves for long while a match is being built, but a wipe goes on by itself: only the browser's own animations do. */
export const COVER_MS = 260;
const UNCOVER_MS = 300;
const BANDS = 5;

/**
 * Bright bands that sweep over the whole page and off again, to change what is behind them unseen.
 * `await wipe.cover()`, change it, then `await wipe.uncover()`. If that takes a while, two balls bounce meanwhile.
 */
export function createWipe() {
  const bands = Array.from({ length: BANDS }, () => el('i'));
  const balls = el('div', { className: 'balls' }, ...createLogoBalls());
  const element = el('div', { className: 'wipe', ariaHidden: 'true' }, ...bands, balls);

  const sweep = async (from: string, to: string, length: number, easing: string) => {
    const moves = bands.map((band, i) => band.animate(
      isCalm() ? [{ opacity: from === '0%' ? 1 : 0 }, { opacity: to === '0%' ? 1 : 0 }] : [{ translate: `${from} 0` }, { translate: `${to} 0` }],
      { duration: length * 0.7, delay: (i / BANDS) * length * 0.3, easing, fill: 'both' },
    ));
    await Promise.all(moves.map((move) => move.finished));
  };

  return {
    async cover() {
      balls.classList.remove('gone');
      document.body.append(element);
      await sweep('-130%', '0%', COVER_MS, 'cubic-bezier(.3, 0, .3, 1)');
    },
    async uncover() {
      balls.classList.add('gone');
      await sweep('0%', '130%', UNCOVER_MS, 'cubic-bezier(.6, 0, .7, 1)');
      element.remove();
    },
  };
}
