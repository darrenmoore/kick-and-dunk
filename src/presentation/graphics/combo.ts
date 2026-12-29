import { defineGraphic } from '../library/graphic.ts';
import { createLettering, isCalm, type Line, paintAhead } from '../library/lettering.ts';
import './combo.css';

export interface Combo {
  /** How many different moves in a row. At 0 it goes away, and the big number begins at 2. */
  count: number;
  /** Everything in this combo so far, oldest first. The last few are shown. */
  tricks: readonly { text: string; points: number }[];
  /** The side of the picture it is on, and comes in from. The right if left out. */
  side?: 'left' | 'right';
}

const SHOWN = 3;
/** It gets hotter as it goes on: from this many moves, this colour. */
const HEAT = [[6, '#b14bff'], [4, '#ff2f8e'], [0, '#ff5a1f']] as const;
const BACKING = '#2b0a22';

const TRICKS = [
  { text: 'Nice dribble!', points: 100 },
  { text: 'Beat defender!', points: 150 },
  { text: 'On the attack!', points: 100 },
  { text: 'Rainbow flick!', points: 250 },
  { text: 'Slam dunk!', points: 400 },
];
const upTo = (count: number): Combo => ({ count, tricks: TRICKS.slice(0, count) });

const edgeOf = (count: number) => HEAT.find(([from]) => count >= from)?.[1] ?? HEAT[0][1];
/** The two pictures of a title. */
const wordFor = (count: number): Parameters<typeof createLettering> => [[{ text: 'Combo x', tone: 'gold' } satisfies Line], { edge: edgeOf(count), backing: BACKING, pixelsPerEm: 48 }];
const numberFor = (count: number): Parameters<typeof createLettering> => [[{ text: `${count}`, tone: 'gold' } satisfies Line], { edge: edgeOf(count), backing: BACKING, pixelsPerEm: 84 }];
/** Longer ones are so rare that painting them may be felt. */
const MOST_READY = 6;
/** Paints the numbers before a match, so that a combo does not hold it up. */
export function readyCombos(): void {
  for (let count = 2; count <= MOST_READY; count++) for (const picture of [wordFor(count), numberFor(count)]) paintAhead(...picture);
}

/** What she just did and what it was worth. Each trick slides in, and the number jumps. */
export default defineGraphic<Combo>({
  label: 'Combo',
  place: 'top-right',
  samples: {
    'Building up': [1, 2, 3, 4, 5].map(upTo),
    'Three in a row': [upTo(3)],
    'Comes and goes': [upTo(2), upTo(3), { count: 0, tricks: [] }],
  },
  build() {
    const element = document.createElement('div');
    element.className = 'combo';
    const title = document.createElement('div');
    // Not only `title`: the front page has a style for that, which would take this one out of its place.
    title.className = 'combo-title';
    const rows = document.createElement('ol');
    element.append(title, rows);
    let last: Combo = { count: 0, tricks: [] };
    /** 1 to go off to the right, and -1 to the left. */
    let way = 1;

    function leave() {
      element.animate(
        isCalm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ translate: '0 0', opacity: 1 }, { translate: `${-8 * way}% 0`, opacity: 1, offset: 0.3 }, { translate: `${120 * way}% 0`, opacity: 0 }],
        { duration: 320, fill: 'forwards', easing: 'ease-in' },
      );
    }

    function count(now: number) {
      // One by itself is not a combo yet: only its row is shown.
      element.style.setProperty('--hot', edgeOf(now));
      title.hidden = now < 2;
      if (title.hidden) return title.replaceChildren();
      // The same word again is the same picture, which has to be off the screen first.
      title.replaceChildren();
      const [word, number] = [createLettering(...wordFor(now)), createLettering(...numberFor(now))];
      title.append(word.element, number.element);
      if (isCalm()) return;
      number.element.animate([
        { transform: 'scale(2.6) rotate(18deg)', opacity: 0 }, { transform: 'scale(0.8) rotate(-6deg)', opacity: 1, offset: 0.4 },
        { transform: 'scale(1.2) rotate(3deg)', offset: 0.7 }, { transform: 'none' },
      ], { duration: 420, easing: 'ease-out' });
      word.glint(120);
    }

    return {
      element,
      show(now) {
        way = now.side === 'left' ? -1 : 1;
        element.dataset.side = now.side ?? 'right';
        if (now.count <= 0) {
          if (last.count > 0) leave();
          else element.style.opacity = '0';
          last = now;
          return;
        }
        element.style.opacity = '1';
        for (const animation of element.getAnimations()) animation.cancel();
        if (now.count !== last.count) count(now.count);
        // A shorter list means that a new combo has begun, so everything in it is new.
        const known = now.tricks.length >= last.tricks.length ? last.tricks.length : 0;
        const first = Math.max(0, now.tricks.length - SHOWN);
        rows.replaceChildren(...now.tricks.slice(first).map(({ text, points }, i) => {
          const row = document.createElement('li');
          const worth = document.createElement('b');
          worth.textContent = `+${points}`;
          row.append(text, worth);
          const isNew = first + i >= known;
          if (isNew && !isCalm()) {
            const delay = Math.max(0, first + i - Math.max(first, known)) * 90;
            row.animate([{ transform: `translateX(${110 * way}%)`, opacity: 0 }, { transform: `translateX(${-6 * way}%)`, opacity: 1, offset: 0.7 }, { transform: 'none' }],
              { duration: 300, delay, fill: 'backwards', easing: 'ease-out' });
            worth.animate([{ scale: 1 }, { scale: 1.6 }, { scale: 1 }], { duration: 320, delay: delay + 240 });
          } else if (!isNew && first > 0 && !isCalm()) {
            row.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
          }
          return row;
        }));
        last = now;
      },
    };
  },
});
