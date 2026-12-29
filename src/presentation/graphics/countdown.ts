import { defineGraphic } from '../library/graphic.ts';
import { createLettering, isCalm, type Tone } from '../library/lettering.ts';
import './countdown.css';

export interface Countdown {
  /** Whole seconds left. 0 is GO! */
  left: number;
}

const GO = { tone: 'gold', edge: '#3dff8f' } as const;
const COLORS: Readonly<Record<number, { tone: Tone; edge: string }>> = {
  0: GO,
  1: { tone: 'rose', edge: '#ff4b6e' },
  2: { tone: 'gold', edge: '#ff9d1f' },
};
const USUAL = { tone: 'ice', edge: '#3fb4ff' } as const;

/** 3, 2, 1, GO! Each lands hard, stays to be read, and makes room for the next. */
export default defineGraphic<Countdown>({
  label: 'Countdown',
  place: 'banner',
  alone: true,
  samples: { '3, 2, 1, GO!': [3, 2, 1, 0].map((left) => ({ left })) },
  build() {
    const element = document.createElement('div');
    element.className = 'countdown';
    element.role = 'img';
    return {
      element,
      show({ left }) {
        const text = left > 0 ? `${left}` : 'GO!';
        const { tone, edge } = COLORS[left] ?? USUAL;
        const lettering = createLettering([{ text, tone }], { edge });
        const ring = document.createElement('div');
        ring.className = 'ring';
        ring.style.setProperty('--edge', edge);
        element.ariaLabel = text;
        element.replaceChildren(ring, lettering.element);
        const duration = left > 0 ? 960 : 800;
        if (isCalm()) {
          ring.remove();
          lettering.element.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration, fill: 'both' });
          return;
        }
        lettering.element.animate([
          { transform: 'scale(1.7) rotate(-10deg)', easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
          { transform: 'scale(1.1, 0.8)', offset: 0.14, easing: 'ease-out' },
          { transform: 'scale(0.96, 1.08)', offset: 0.24, easing: 'ease-in-out' },
          { transform: 'none', offset: 0.34 },
          { transform: 'scale(1.06)', offset: 0.8, easing: 'ease-in' },
          { transform: 'scale(0)' },
        ], { duration, fill: 'both' });
        ring.animate([{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'scale(0.6)', opacity: 0.9, offset: 0.15 }, { transform: 'scale(1.3)', opacity: 0 }],
          { duration: 600, delay: 110, fill: 'both', easing: 'ease-out' });
      },
    };
  },
});
