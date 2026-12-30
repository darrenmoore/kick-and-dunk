import { glowOf, team } from '../../content/lookup.ts';
import { badge } from '../library/badge.ts';
import { defineGraphic } from '../library/graphic.ts';
import { isCalm } from '../library/lettering.ts';
import './scoreboard.css';

interface TeamScore { team: string; score: number }

export interface Scoreboard {
  left: TeamScore;
  /** Left out in practice, which has only one team and no clock. */
  right?: TeamScore;
  /** "1st half", "Golden goal". Only seen when there are two teams. */
  period?: string;
  /** Seconds left. Left out, there is no clock, only the period. */
  seconds?: number;
}

const LATE_SECONDS = 10;
/** Letters. Every team in teams.json fits on one line. */
const LONG_NAME = 8;
const WIDTH = 710;
/** As far as one side reaches. */
const ONE_SIDE = 290;
// Drawn for the left side. The right side is the same turned round.
const FRAME = 'M84 30H170L178 21H252L260 30V64L272 76 267 93H178L170 86H46L34 72Z';
const FLAMES = 'M70 88H44L31 74 6 46 25 50 3 18 36 34 25 3 60 26 52 9 90 30Z';
const PANEL = 'M168 54 183 27H250L255 32V66L264 77 262 87H183Z';

const clockFace = (seconds: number) => {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
};

const side = (name: 'left' | 'right') => {
  const at = (x: number) => (name === 'left' ? x : WIDTH - x);
  return `
    <g class="side ${name}">
      <g ${name === 'right' ? `transform="translate(${WIDTH} 0) scale(-1 1)"` : ''}>
        ${[22, 15, 9].map((width) => `<path class="halo" stroke-width="${width}" d="${FRAME}" />`).join('')}
        <path class="frame" d="${FRAME}" /><path class="panel" d="${PANEL}" /><path class="blink" d="${PANEL}" />
        <path class="line" d="${FRAME}" /><path class="core" d="${FRAME}" />
      </g>
      <g transform="translate(${at(58)} 55) scale(0.84)"><g class="badge move"></g></g>
      <text class="name" x="${at(136)}" y="67" font-size="25"></text>
      <text class="score move" x="${at(215)}" y="75" font-size="50"></text>
      <text class="gain move" x="${at(215)}" y="128" font-size="40" opacity="0"></text>
    </g>`;
};

/** Both teams, the score, which half it is and the time left. Whoever scores gets a jolt. */
export default defineGraphic<Scoreboard>({
  label: 'Scoreboard',
  place: 'top',
  samples: {
    'Blue scores': [
      { left: { team: 'blue', score: 2 }, right: { team: 'red', score: 1 }, period: '2nd half', seconds: 138 },
      { left: { team: 'blue', score: 4 }, right: { team: 'red', score: 1 }, period: '2nd half', seconds: 137 },
      { left: { team: 'blue', score: 4 }, right: { team: 'red', score: 1 }, period: '2nd half', seconds: 136 },
    ],
    'Red scores': [
      { left: { team: 'blue', score: 2 }, right: { team: 'red', score: 1 }, period: '1st half', seconds: 54 },
      { left: { team: 'blue', score: 2 }, right: { team: 'red', score: 2 }, period: '1st half', seconds: 53 },
      { left: { team: 'blue', score: 2 }, right: { team: 'red', score: 2 }, period: '1st half', seconds: 52 },
    ],
    'Last seconds': [5, 4, 3, 2, 1, 0].map((seconds) => (
      { left: { team: 'blue', score: 12 }, right: { team: 'red', score: 11 }, period: '2nd half', seconds })),
    'No clock': [{ left: { team: 'blue', score: 0 }, right: { team: 'red', score: 0 }, period: 'First to 5' }],
    Practice: [0, 1, 3].map((score) => ({ left: { team: 'blue', score } })),
  },
  build() {
    const element = document.createElement('div');
    element.className = 'scoreboard';
    // The flames never stop, so each is a drawing of its own. Inside the big one, all of it would be drawn again for
    // every picture; this way the graphics card moves them by itself.
    element.innerHTML = `
      <svg class="flames left" viewBox="0 0 96 94"><path d="${FLAMES}" /></svg>
      <svg class="flames right" viewBox="0 0 96 94"><path transform="translate(96 0) scale(-1 1)" d="${FLAMES}" /></svg>
      <svg class="board" viewBox="0 0 ${WIDTH} 100">
        ${side('left')}${side('right')}
        <g class="middle">
          <path class="clock" d="M293 12H417L434 52 417 92H293L276 52Z" />
          <text class="period" x="355" y="36"></text>
          <text class="time move" x="355" y="78" font-size="43"></text>
        </g>
      </svg>`;
    const find = (selector: string) => {
      const found = element.querySelector(selector);
      if (!found) throw new Error(`The scoreboard has no ${selector}`);
      return found;
    };
    let last: Scoreboard | undefined;

    function jolt(where: string, gained: number) {
      const gain = find(`${where} .gain`);
      gain.textContent = `+${gained}`;
      if (isCalm()) return;
      find(`${where} .score`).animate([
        { transform: 'scale(1)' }, { transform: 'scale(2.3) rotate(-12deg)', offset: 0.25 }, { transform: 'scale(0.85) rotate(4deg)', offset: 0.55 },
        { transform: 'scale(1.12)', offset: 0.75 }, { transform: 'scale(1)' },
      ], { duration: 650, easing: 'ease-out' });
      find(`${where} .badge`).animate([
        { transform: 'scale(1)' }, { transform: 'scale(1.5) rotate(-9deg)', offset: 0.3 }, { transform: 'scale(1.4) rotate(8deg)', offset: 0.55 }, { transform: 'scale(1)' },
      ], { duration: 800, easing: 'ease-in-out' });
      find(`${where} .blink`).animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
      gain.animate([
        { opacity: 0, transform: 'translateY(-40px) scale(0.4)' }, { opacity: 1, transform: 'scale(1.25)', offset: 0.18 },
        { opacity: 1, transform: 'scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translateY(14px)' },
      ], { duration: 1300, easing: 'ease-out' });
    }

    function showSide(name: 'left' | 'right', now: TeamScore, before: TeamScore | undefined) {
      const where = `.${name}`;
      if (now.team !== before?.team) {
        const { label, player, badge: animal } = team(now.team);
        for (const part of element.querySelectorAll<SVGElement>(where)) part.style.setProperty('--team', player.shirt);
        for (const part of element.querySelectorAll<SVGElement>(where)) part.style.setProperty('--light', glowOf(now.team) ?? player.shirt);
        find(`${where} .badge`).innerHTML = badge(animal);
        const nameplate = find(`${where} .name`);
        // Two long words go under each other, or they would be too small to read.
        const [, one = label, two] = label.length > LONG_NAME ? /^(\S+)\s+(.+)$/.exec(label) ?? [] : [];
        const lines = two === undefined ? [one] : [one, two];
        nameplate.setAttribute('font-size', `${two === undefined ? Math.min(25, 150 / label.length) : Math.min(17, 125 / Math.max(...lines.map(({ length }) => length)))}`);
        nameplate.replaceChildren(...lines.map((line, i) => {
          const part = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
          part.textContent = line;
          part.setAttribute('x', nameplate.getAttribute('x') ?? '0');
          part.setAttribute('y', `${lines.length > 1 ? 56 + i * 17 : 67}`);
          return part;
        }));
        // Only a long name on one line is made smaller and squeezed. The attribute would also stretch a short one.
        if (two === undefined && label.length > 5) nameplate.setAttribute('textLength', '70');
        else nameplate.removeAttribute('textLength');
        nameplate.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      find(`${where} .score`).textContent = `${now.score}`;
      if (before && now.team === before.team && now.score > before.score) jolt(where, now.score - before.score);
    }

    return {
      element,
      show(now) {
        element.classList.toggle('calm', isCalm());
        const { left, right, period = '', seconds } = now;
        const width = right ? WIDTH : ONE_SIDE;
        element.classList.toggle('alone', !right);
        element.style.setProperty('--width', `${width}`);
        find('.board').setAttribute('viewBox', `0 0 ${width} 100`);
        showSide('left', left, last?.left);
        if (right) showSide('right', right, last?.right);
        const title = find('.period');
        title.textContent = period;
        title.setAttribute('font-size', `${seconds === undefined ? Math.min(24, 205 / period.length) : 19}`);
        title.setAttribute('y', seconds === undefined ? '60' : '36');
        const time = find('.time');
        const shown = seconds === undefined ? '' : clockFace(seconds);
        const late = seconds !== undefined && seconds <= LATE_SECONDS;
        find('.middle').classList.toggle('late', late);
        if (time.textContent !== shown) {
          time.textContent = shown;
          if (late && last && !isCalm()) time.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
        }
        last = now;
      },
    };
  },
});
