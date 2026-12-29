import { cfg } from '../../content/config.ts';
import { createRandom } from '../../core/random.ts';
import { defineGraphic } from '../library/graphic.ts';
import { createLettering, isCalm, type Line, paintAhead, type Tone } from '../library/lettering.ts';
import './big-words.css';

export interface BigWords {
  /** A new line in it starts a second row. The last row is gold and any above it ice blue. */
  text: string;
  /** Adds a plate underneath. */
  points?: number;
  /** The colour of the neon. Pink if left out. */
  color?: string;
  /** For the last row, if it should not be gold. */
  tone?: Tone;
  /** Smaller, sooner gone and with less going off, for something good that is not a score. */
  small?: true;
}

const PINK = '#ff3fe0';
const SPARKS = ['#fff27a', '#ffffff', '#5fe6ff', '#ff7af0'];
/** Drawn in a box of 100 by 100. */
const SHAPES = {
  star: 'M50 0 62 36 100 38 69 60 80 97 50 75 20 97 31 60 0 38 38 36Z',
  zap: 'M58 0 12 56H44L30 100 88 38H54L78 0Z',
  shard: 'M0 50 70 40 100 50 70 60Z',
};
const IN_TURN = ['star', 'shard', 'zap', 'shard'] as const;
/** Words up to this long are full size. Longer ones are made to fit. */
const FULL_SIZE_LETTERS = 9.5;
const SMALL = 0.62;
/** For one em of full size words, on a big screen. */
const FULL_SIZE_PIXELS = 144;

/** Lightning sticking out from behind the words, drawn for a box of 570 by 280 and stretched to fit. */
const BOLTS = [
  'M190 48 58 34 98 60 72 68 96 86 0 112 64 104 36 132 190 118Z',
  'M190 146 50 164 84 170 48 200 200 190Z',
  'M330 190 214 216 230 220 176 242 340 226Z',
  'M330 74 482 10 462 36 552 26 470 66 350 110Z',
  'M420 118 566 104 532 124 562 136 508 146 524 172 410 164Z',
];

/** The last line steps to the right and is a little bigger, as if it had been thrown after the first. */
const linesOf = ({ text, tone = 'gold' }: BigWords) => text.split('\n').map((row, i, rows): Line => (
  i === rows.length - 1 ? { text: row, tone } : { text: row, tone: 'ice', size: 0.92, indent: -0.83 }));

/** Made to fit, and smaller for what is not a score. */
const fitOf = ({ text, small }: BigWords) => Math.min(1, FULL_SIZE_LETTERS / Math.max(...text.split('\n').map(({ length }) => length))) * (small ? SMALL : 1);
/** No bigger than they will be seen, because a match knows a good many. */
const paintOf = (words: BigWords) => ({ edge: words.color ?? PINK, pixelsPerEm: Math.ceil(FULL_SIZE_PIXELS * fitOf(words)) });

/** Paints words before a match, so that the first time they are said does not hold it up. */
export const readyBigWords = (words: BigWords) => paintAhead(linesOf(words), paintOf(words));

const make = (className: string) => {
  const part = document.createElement('div');
  part.className = className;
  return part;
};

function lightning(): string {
  const all = (className: string) => BOLTS.map((bolt) => `<path class="${className}" d="${bolt}" />`).join('');
  return `<svg class="bolts" viewBox="0 0 570 280" preserveAspectRatio="none" aria-hidden="true">${all('haze')}${all('bolt')}${all('core')}</svg>`;
}

/** Fades in, stays long enough to read, and fades out. */
const quietly = (element: HTMLElement, duration: number) =>
  element.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], { duration, fill: 'both' });

export default defineGraphic<BigWords>({
  label: 'Big words',
  place: 'middle',
  samples: {
    'Mega Dunk': [{ text: 'Mega\nDunk!', points: 2 }],
    'Rocket Kick': [{ text: 'Rocket Kick!', points: 1, color: '#c04bff' }],
    Goal: [{ text: 'Goal!', color: '#2f8bff' }],
    Hoop: [{ text: 'Hoop!', points: 2, color: '#ff4b2f' }],
    'Long hoop': [{ text: 'Long\nHoop!', points: 3, color: '#ff4b2f' }],
    'They score': [{ text: 'Red scores!', color: '#e0262f', tone: 'own', small: true }],
    Save: [{ text: 'Save!', color: '#3fe6ff', small: true }],
    'Half time': [{ text: 'Half time', color: '#8a5cff' }],
    'Golden goal': [{ text: 'Golden goal!\nNext one wins!', color: '#ffc21f' }],
    'Full time': [{ text: 'Full time!', color: '#8a5cff' }],
  },
  build() {
    const element = make('big-words');
    element.role = 'img';
    const random = createRandom(7);

    /** The letters land one by one, the last ones hardest, and everything behind them goes off as they do. */
    function play(tilt: HTMLElement, lettering: ReturnType<typeof createLettering>, letters: number, small: boolean, total: number) {
      const each = Math.min(34, 300 / letters);
      const landed = 100 + letters * each;
      lettering.land(each);
      lettering.glint(landed + 230);
      lettering.hop(landed + 480, each);
      tilt.animate([
        { transform: 'none' }, { transform: 'translate(-0.09em, 0.07em) rotate(-1.4deg)' }, { transform: 'translate(0.07em, -0.05em) rotate(1deg)' },
        { transform: 'translate(-0.04em, 0.02em)' }, { transform: 'none' },
      ], { duration: 260, delay: landed });

      const behind = (part: Element | null, frames: Keyframe[], duration: number, delay = landed - 60) =>
        part?.animate(frames, { duration, delay, fill: 'both', easing: 'ease-out' });
      behind(tilt.querySelector('.aura'), [{ scale: 0.3, opacity: 0 }, { scale: 1.15, opacity: 1, offset: 0.6 }, { scale: 1, opacity: 0.85 }], 420);
      behind(tilt.querySelector('.flash'), [{ scale: 0.2, opacity: 0 }, { scale: 0.9, opacity: 0.85, offset: 0.2 }, { scale: 1.5, opacity: 0 }], 520);
      behind(tilt.querySelector('.ring'), [{ scale: 0.25, opacity: 0 }, { scale: 0.5, opacity: 1, offset: 0.12 }, { scale: 2, opacity: 0 }], 560);

      // The whole drawing at once: the graphics card can move that by itself, but not the lines inside it.
      const bolts = tilt.querySelector('.bolts');
      const struck = landed - 40;
      behind(bolts, [{ scale: 0.4, opacity: 0 }, { scale: 1.16, opacity: 1, offset: 0.55 }, { scale: 1, opacity: 1 }], 260, struck);
      // Jumps between a few shapes, as electricity does. Small moves, never on and off, so it does not flash.
      bolts?.animate([{ transform: 'none' }, { transform: 'scale(1.05, 0.95) skewX(3deg)' }, { transform: 'scale(0.97, 1.06) skewX(-3deg)' }],
        { duration: 330, delay: struck + 260, easing: 'steps(1)', iterations: Math.max(1, Math.floor((total - struck - 260) / 330)) });

      const count = cfg('effects.bigWords.sparks') * (small ? 0.4 : 1);
      for (let i = 0; i < count; i++) {
        const shape = IN_TURN[i % IN_TURN.length] ?? 'star';
        const color = SPARKS[Math.floor(random() * SPARKS.length)] ?? '#fff';
        tilt.insertAdjacentHTML('afterbegin', `<svg class="spark ${shape}" viewBox="0 0 100 100"><path fill="${color}" d="${SHAPES[shape]}" /></svg>`);
        const angle = ((i + random() * 0.8) / count) * Math.PI * 2;
        const far = 2.3 + random() * 2.2;
        const [x, y] = [Math.cos(angle) * far * 1.25, Math.sin(angle) * far * 0.72];
        const isShard = shape === 'shard';
        const turned = isShard ? (Math.atan2(y, x) * 180) / Math.PI : random() * 360;
        const turns = isShard ? turned : turned + (random() - 0.5) * 700;
        const size = 0.6 + random() * 0.9;
        behind(tilt.firstElementChild, [
          { transform: `rotate(${turned}deg) scale(0)` },
          { transform: `translate(${x * 0.85}em, ${y * 0.85}em) rotate(${(turned + turns) / 2}deg) scale(${size})`, offset: 0.5 },
          { transform: `translate(${x}em, ${y + (isShard ? 0 : 0.7)}em) rotate(${turns}deg) scale(0)` },
        ], 700 + random() * 500, landed - 40);
      }

      tilt.querySelector('.points')?.animate([
        { transform: 'skewX(-12deg) translateX(3em) scale(0.3)', opacity: 0 },
        { transform: 'skewX(-12deg) translateX(-0.2em) scale(1.25)', opacity: 1, offset: 0.6 },
        { transform: 'skewX(-12deg)', opacity: 1 },
      ], { duration: 300, delay: landed + 60, fill: 'backwards', easing: 'ease-out' });

      // It flies up to the score, fast, and stays unseen until the next one. It does not fade, because everything in it
      // would have to be drawn together somewhere else first, for every picture and from the start.
      element.animate([{ transform: 'none' }, { transform: 'scale(1.07)', offset: 0.35 }, { transform: 'translateY(-18cqw) scale(0)' }],
        { duration: 220, delay: total - 220, fill: 'forwards', easing: 'ease-in' });
    }

    return {
      element,
      show(words) {
        const { text, points, color = PINK, small = false } = words;
        const total = cfg(small ? 'effects.bigWords.smallSeconds' : 'effects.bigWords.seconds') * 1000;
        for (const animation of element.getAnimations()) animation.cancel();
        element.classList.toggle('small', small);
        const rows = text.split('\n');
        element.style.setProperty('--fit', `${fitOf(words)}`);
        element.style.setProperty('--edge', color);
        // The same words again are the same pictures, which have to be off the screen first.
        element.replaceChildren();
        const lettering = createLettering(linesOf(words), paintOf(words));
        const tilt = make('tilt');
        tilt.innerHTML = lightning();
        tilt.prepend(make('aura'), make('flash'), make('ring'));
        tilt.append(lettering.element);
        const unit = points === 1 ? 'pt' : 'pts';
        if (points !== undefined) {
          const plate = make('points');
          const number = document.createElement('b');
          number.textContent = `${points}`;
          plate.append(number, ` ${unit}`);
          tilt.append(plate);
        }
        element.ariaLabel = [rows.join(' '), ...(points === undefined ? [] : [`${points} ${unit}`])].join(' ');
        element.replaceChildren(tilt);
        if (small || isCalm()) for (const part of tilt.querySelectorAll('.flash, .ring')) part.remove();
        if (isCalm()) quietly(element, total);
        else play(tilt, lettering, text.length, small, total);
      },
    };
  },
});
