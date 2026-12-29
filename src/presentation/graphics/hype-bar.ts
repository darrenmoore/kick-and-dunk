import { defineGraphic } from '../library/graphic.ts';
import { isCalm } from '../library/lettering.ts';
import './hype-bar.css';

export interface Hype {
  /** From 0 to 1. */
  hype: number;
}

const PARTS = 8;
const EMBERS = 9;
const PLATE = 'M46 98Q26 97 30 74L40 46Q48 31 68 30L200 46 486 32Q511 31 512 49V58L506 63V79Q505 98 482 98Z';
const BOLT = 'M90 8 32 70H60L38 112 98 50H68Z';
const STREAKS = ['M34 40 2 88 30 72Z', 'M196 44 262 28 232 42 330 33 240 48Z', 'M330 100 432 92 412 100 520 100 400 107Z', 'M508 60 530 44 520 60Z'];
/** One gradient over all the parts together, so that the last ones look the hottest. */
const HEAT = [['0', '#fff04d'], ['.55', '#ffd01f'], ['1', '#ff9d14']] as const;
/** Where the electricity along the edge is, one picture after the other. */
const ARCS = [0, -73, -147];
const RAINBOW = [['0', '#4de8ff'], ['.45', '#ff5fe0'], ['.8', '#ffd01f'], ['1', '#fff04d']] as const;

/** Part `i`, filled this far from its left. They get taller towards the full end. */
function shape(i: number, fill: number): string {
  const slant = 11;
  const left = 96 + i * 39.5;
  const right = left + 34.5 * fill;
  const [top, bottom] = [68 - i * 2.5, 91 - i * 0.7];
  return `${left + slant} ${top} ${right + slant} ${top - 0.6} ${right} ${bottom} ${left} ${bottom}`;
}

let made = 0;

/** How near she is to a super move. The parts pop in as it fills, and at the top the whole thing turns gold. */
export default defineGraphic<Hype>({
  label: 'Hype bar',
  place: 'bottom-right',
  samples: {
    'Filling up': [{ hype: 0.2 }, { hype: 0.45 }, { hype: 0.78 }, { hype: 1 }],
    Nearly: [{ hype: 0.78 }],
    Full: [{ hype: 1 }],
    'Used up': [{ hype: 1 }, { hype: 0 }],
  },
  build() {
    const element = document.createElement('div');
    element.className = 'hype-bar';
    // Names inside an SVG are shared by the whole page.
    const id = `hype-${made++}`;
    const stops = (list: readonly (readonly [string, string])[]) =>
      list.map(([at, color]) => `<stop offset="${at}" stop-color="${color}" />`).join('');
    const numbers = Array.from({ length: PARTS }, (_, i) => i);
    // Whatever never stops moving is a drawing of its own, which the graphics card moves by itself. Inside the big
    // one, all of it would be drawn again for every picture.
    const box = 'viewBox="0 0 532 115" aria-hidden="true"';
    element.innerHTML = `
      ${[0, 1].map((n) => `<svg class="streaks" ${box}>${STREAKS.filter((_, i) => i % 2 === n).map((streak) => `<path d="${streak}" />`).join('')}</svg>`).join('')}
      <svg class="body" ${box}>
        <defs>
          <linearGradient id="${id}-heat" gradientUnits="userSpaceOnUse" x1="96" x2="420">${stops(HEAT)}</linearGradient>
          <linearGradient id="${id}-rainbow" gradientUnits="userSpaceOnUse" x1="96" x2="420">${stops(RAINBOW)}</linearGradient>
        </defs>
        ${[26, 18, 11].map((width) => `<path class="halo" stroke-width="${width}" d="${PLATE}" />`).join('')}
        <path class="plate" d="${PLATE}" /><path class="core" d="${PLATE}" />
        ${numbers.map((i) => `<polygon class="slot" points="${shape(i, 1)}" />`).join('')}
        ${numbers.map(() => '<polygon class="lit" />').join('')}
        <text x="112" y="58" font-size="31" stroke-width="9" transform="rotate(-3 112 58)">HYPE</text>
        <text class="percent" x="497" y="78" font-size="25" stroke-width="5" text-anchor="end"></text>
      </svg>
      ${ARCS.map((offset, i) => `<svg class="arc" style="--n: ${i}" ${box}><path class="wide" stroke-dashoffset="${offset}" d="${PLATE}" /><path stroke-dashoffset="${offset}" d="${PLATE}" /></svg>`).join('')}
      <div class="sheen"><i></i></div>
      <div class="embers"></div>
      <svg class="bolt" ${box}>
        <defs><linearGradient id="${id}-bolt" x2="0.3" y2="1"><stop offset=".52" stop-color="#fff04d" /><stop offset=".53" stop-color="#ffb514" /></linearGradient></defs>
        <path class="out" d="${BOLT}" /><path class="ink" d="${BOLT}" /><path class="rim" d="${BOLT}" /><path fill="url(#${id}-bolt)" d="${BOLT}" />
      </svg>`;
    const lit = element.querySelectorAll('.lit');
    const percent = element.querySelector('.percent');
    const embers = element.querySelector('.embers');
    const bolt = element.querySelector('.bolt');
    let before = 0;

    return {
      element,
      show({ hype }) {
        const amount = Math.min(1, Math.max(0, hype));
        const full = amount >= 1;
        element.classList.toggle('full', full);
        element.classList.toggle('calm', isCalm());
        element.style.setProperty('--amount', `${amount}`);
        // Rounded down, or it would say 100% before the super is ready.
        if (percent) percent.textContent = full ? 'MAX!' : `${Math.floor(amount * 100 + 1e-6)}%`;

        let wait = 0;
        lit.forEach((part, i) => {
          const fill = Math.min(1, Math.max(0, amount * PARTS - i));
          const points = fill > 0.02 ? shape(i, fill) : '';
          part.setAttribute('points', points);
          part.setAttribute('fill', `url(#${id}-${full ? 'rainbow' : 'heat'})`);
          // New parts pop one after the other. Those already lit are left alone, except when it fills up.
          if (!points || isCalm() || (!full && before * PARTS >= i + 1) || (full && before >= 1)) return;
          part.animate([
            { transform: 'scale(0.6, 0)', fill: '#fff' }, { transform: 'scale(1.15, 1.7)', fill: '#fff', offset: 0.4 },
            { transform: 'scale(0.98, 0.85)', offset: 0.7 }, { transform: 'none' },
          ], { duration: 340, delay: wait++ * 60, fill: 'backwards', easing: 'ease-out' });
        });

        if (embers) {
          const count = Math.round(amount * EMBERS);
          if (embers.childElementCount !== count) {
            embers.innerHTML = Array.from({ length: count }, (_, n) => {
              const x = 104 + ((n * 0.618) % 1) * 330 * amount;
              return `<i style="--n: ${n}; left: ${((x / 532) * 100).toFixed(1)}%"></i>`;
            }).join('');
          }
        }
        if (amount > before && !isCalm()) {
          bolt?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5) rotate(-14deg)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
          if (full) element.animate([{ transform: 'none' }, { transform: 'scale(1.14) rotate(-2deg)', offset: 0.35 }, { transform: 'scale(0.97)', offset: 0.7 }, { transform: 'none' }], { duration: 520, delay: 260, easing: 'ease-out' });
        }
        before = amount;
      },
    };
  },
});
