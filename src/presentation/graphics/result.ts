import { team } from '../../content/lookup.ts';
import { badge } from '../library/badge.ts';
import { defineGraphic } from '../library/graphic.ts';
import { createLettering, isCalm, type Tone } from '../library/lettering.ts';
import './result.css';

interface TeamScore { team: string; score: number }

export interface Result {
  /** How it went for the person playing. */
  ending: 'won' | 'lost' | 'drew';
  left: TeamScore;
  right: TeamScore;
  /** The big words. Left out, the usual ones. */
  words?: string;
  /** One thing to remember, under the score. */
  memory?: { icon: MemoryIcon; text: string };
}

/** Little pictures for the thing to remember, each 24 by 24. */
const ICONS = {
  target: '<circle cx="12" cy="12" r="10.500" fill="#fff" /><circle cx="12" cy="12" r="8" fill="#ff3f5e" /><circle cx="12" cy="12" r="5" fill="#fff" /><circle cx="12" cy="12" r="2.500" fill="#ff3f5e" />',
  flame: '<path fill="#ff6a1f" d="M12 1C14 6 20 8 20 15a8 8 0 0 1-16 0c0-3 2-5 3-7 1 2 2 3 3 3 1-3 0-6 2-10Z" /><path fill="#ffd23f" d="M12 11c1 3 4 4 4 7a4 4 0 0 1-8 0c0-2 1-2 2-4 1 1 2-1 2-3Z" />',
  clock: '<circle cx="12" cy="13" r="9.500" fill="#fff" stroke="#3fd0ff" stroke-width="2.500" /><path d="M12 7.500V13l4 2.500M9 1.500h6" fill="none" stroke="#1b1546" stroke-width="2.400" stroke-linecap="round" />',
  basketball: '<circle cx="12" cy="12" r="10.500" fill="#ff8a2b" /><path d="M1.500 12h21M12 1.500v21M4.500 4.500c5 4 5 11 0 15M19.500 4.500c-5 4-5 11 0 15" fill="none" stroke="#3a1a2c" stroke-width="1.600" />',
  football: '<circle cx="12" cy="12" r="10.500" fill="#fff" /><path fill="#241c44" d="M12 7.500 16.300 10.600 14.700 15.700H9.300L7.700 10.600ZM12 1.500l2.500 1.800L12 5 9.500 3.300ZM22 10l-1.500 3-2-2.200.8-2.800ZM2 10l1.500 3 2-2.200L4.700 8ZM17.500 20.500l-3.100.6 1.100-2.900 2.900-.2ZM6.500 20.500l3.100.6-1.100-2.900-2.900-.2Z" />',
  glove: '<path fill="#fff" stroke="#1b1546" stroke-width="1.200" d="M6 22V14L2.500 9.500 5 8l2 2.500V3.500q1.500-1.500 2.800 0V9 2q1.500-1.500 2.900 0v7-6q1.500-1.300 2.800 0v7-4.500q1.500-1.200 2.700 0V15q0 4-2.200 7Z" /><path fill="#7ee05a" d="M6 18.500h11.500L16 22H6Z" />',
  star: '<path fill="#ffd23f" stroke="#ff9d14" stroke-width="1" d="m12 1 3.300 7 7.700.9-5.700 5.200 1.600 7.600L12 17.900 5.100 21.700l1.600-7.600L1 8.900 8.700 8Z" />',
  boot: '<path fill="#fff" d="M3 4h7l1.500 5L20 12.500q3 1.200 3 4.500H2.500Z" /><path fill="#ff4fa3" d="M2.500 17H23l-.6 2.500H2.500Z" /><path fill="#1b1546" d="M4 19.500h2.500V22H4Zm5 0h2.500V22H9Zm6 0h2.500V22H15Z" />',
  arrows: '<path fill="#7ee05a" d="M1 8h12V3.500L22.500 9.500 13 15.500V11H1Z" transform="translate(0 -2)" /><path fill="#4fe3ff" d="M23 16H11v-4.500L1.500 17 11 22.500V19h12Z" transform="translate(0 .5)" />',
  shoe: '<path fill="#4fe3ff" d="M7 6h5l2 4 6.500 2.500Q23 13.500 23 17H6Z" /><path fill="#fff" d="M6 17h17v2.500H6Z" /><path d="M0 8h5M1 12h4M-.5 16H4" stroke="#ffd23f" stroke-width="2" stroke-linecap="round" />',
} as const;
export type MemoryIcon = keyof typeof ICONS;

const ENDINGS: Readonly<Record<Result['ending'], { text: string; tone: Tone; edge: string; card: string }>> = {
  won: { text: 'You win!', tone: 'ice', edge: '#25c8ff', card: '#12308f' },
  lost: { text: 'Try again', tone: 'rose', edge: '#ff3b5c', card: '#4a0b2b' },
  drew: { text: 'So close!', tone: 'gold', edge: '#c04bff', card: '#35106e' },
};

/** The words are made to fit: this many letters at 1em. */
const WHOLE_CARD = 59;
// Drawn in a box of 600 by 190.
const CARD = 'M36 48 566 14 584 30 560 150 572 162 34 180 18 166Z';
const SPLIT_CARD = 'M8 66 44 52 30 34 330 26 318 40 592 8 566 44 588 58 548 148 566 160 292 176 306 158 18 184 46 150 22 138Z';
const CROWN = 'M-46 26-58-24-28-6 0-46 28-6 58-24 46 26Z';
const BOLTS = ['M150 6 96 14 122 24 88 40 150 30 132 20Z', 'M452 2 506-10 492 6 528 4 470 28 482 12Z', 'M4 92-40 126-14 124-34 152 12 132-8 130Z', 'M548 172 604 196 576 198 596 222 536 196 558 194Z'];

/** The end of a match: how it went for her, and the score. */
export default defineGraphic<Result>({
  label: 'Result',
  place: 'headline',
  alone: true,
  samples: {
    'You win': [{ ending: 'won', left: { team: 'blue', score: 7 }, right: { team: 'red', score: 5 } }],
    'Try again': [{ ending: 'lost', left: { team: 'blue', score: 5 }, right: { team: 'red', score: 7 } }],
    Draw: [{ ending: 'drew', left: { team: 'blue', score: 12 }, right: { team: 'red', score: 12 } }],
    'Long words': [{
      ending: 'won', words: 'What a comeback!', left: { team: 'blue', score: 10 }, right: { team: 'red', score: 9 },
      memory: { icon: 'football', text: 'You had the ball for 104 seconds!' },
    }],
  },
  build() {
    const element = document.createElement('div');
    element.className = 'result';

    const side = ({ team: id, score }: TeamScore) => {
      const { label, player, badge: animal } = team(id);
      return {
        color: player.shirt,
        crest: `<div class="crest" style="--team: ${player.shirt}"><svg viewBox="-52 -56 104 112" aria-hidden="true"><g class="badge">${badge(animal)}</g></svg><span>${label}</span></div>`,
        points: `<b style="--team: ${player.shirt}">${score}</b>`,
      };
    };

    return {
      element,
      show({ ending, left, right, words, memory }) {
        const { text: usual, tone, edge, card } = ENDINGS[ending];
        const text = words ?? usual;
        const [home, away] = [side(left), side(right)];
        const shape = ending === 'lost' ? SPLIT_CARD : CARD;
        element.dataset.ending = ending;
        element.style.setProperty('--edge', edge);
        element.style.setProperty('--card', card);
        element.innerHTML = `
          <div class="title">
            <svg class="bolts" viewBox="0 0 600 190" aria-hidden="true">${BOLTS.map((bolt) => `<path d="${bolt}" />`).join('')}</svg>
            <svg class="card" viewBox="0 0 600 190" aria-hidden="true">
              ${[30, 20, 12].map((width) => `<path class="halo" stroke-width="${width}" d="${shape}" />`).join('')}<path class="plate" d="${shape}" /><path class="core" d="${shape}" /></svg>
            <svg class="crown" viewBox="-66 -54 132 88" aria-hidden="true"><path class="ink" d="${CROWN}" /><path class="gold" d="${CROWN}" /><path class="shade" d="M-46 26-50 9Q0-3 50 9L46 26Z" /></svg>
          </div>
          <div class="panel" style="--left: ${home.color}; --right: ${away.color}">${home.crest}${home.points}<i>-</i>${away.points}${away.crest}</div>
          ${memory ? `<div class="memory"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[memory.icon]}</svg><span></span></div>` : ''}`;
        element.querySelector('.memory span')?.append(memory?.text ?? '');
        const lettering = createLettering([{ text, tone }], { edge, backing: '#0b0a2c' });
        lettering.element.style.fontSize = `${WHOLE_CARD / Math.max(8, text.length)}em`;
        const title = element.querySelector('.title');
        title?.append(lettering.element);
        element.role = 'img';
        // The usual words first, so that everybody knows how it went.
        element.ariaLabel = `${usual}${text === usual ? '' : ` ${text}`} ${team(left.team).label} ${left.score}, ${team(right.team).label} ${right.score}${memory ? `. ${memory.text}` : ''}`;
        if (isCalm()) {
          element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
          return;
        }

        const move = (selector: string, frames: Keyframe[], duration: number, delay: number) =>
          element.querySelector(selector)?.animate(frames, { duration, delay, fill: 'backwards', easing: 'ease-out' });
        const pop = [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.6 }, { transform: 'none' }];
        move('.card', [{ transform: 'scale(0.2, 0.05)' }, { transform: 'scale(1.06, 1.15)', offset: 0.6 }, { transform: 'none' }], 260, 0);
        lettering.land(45, 120);
        const landed = 260 + text.length * 45;
        lettering.glint(landed + 200);
        move('.panel', [{ transform: 'translateY(-60%) scale(0.6)', opacity: 0 }, { transform: 'translateY(6%) scale(1.04)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], 380, landed);
        move('.memory', [{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 320, landed + 420);
        if (ending === 'lost') return;
        move('.bolts', pop, 320, landed - 40);
        move('.crown', [{ transform: 'translateY(-250%) rotate(-30deg)' }, { transform: 'scale(1.2, 0.75)', offset: 0.6 }, { transform: 'translateY(-14%) scale(0.95, 1.08)', offset: 0.8 }, { transform: 'none' }], 520, landed + 60);
        lettering.hop(landed + 700, 45);
      },
    };
  },
});
