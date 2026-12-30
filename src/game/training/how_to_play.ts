import { el } from '../../../tools/shared/dom.ts';
import { capFor, runCaps } from '../input/key_caps.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { backButton } from '../menus/pieces/back.ts';
import { pictureButton, replay, wayOn } from '../menus/pieces/button.ts';
import { icon } from '../menus/pieces/icons.ts';
import { answerOnce } from '../menus/pieces/page.ts';
import { gameAudio } from '../sound.ts';
import './how_to_play.css';

/** Somebody running to the right, 100 tall, with the feet on 0,0. `turned` makes them run to the left. */
const kid = (x: number, look: 'blue' | 'red', arms: string, legs: string, turned = false) => `
  <g class="kid ${look}" transform="translate(${x} 150) scale(${turned ? -1 : 1} 1)">
    <path class="hair" d="${look === 'blue' ? 'M-14-86Q-46-98-62-66-46-70-40-58-32-72-12-72Z' : 'M-20-70Q-26-60-18-56L-6-62Z'}" />
    <path class="limb skin" d="${arms}" /><path class="limb sock" d="${legs}" />
    <path class="shorts" d="M-13-32H12L15-15H-15Z" /><path class="shirt" d="M-13-52Q0-58 13-52L14-27H-15Z" />
    <circle class="skin" cx="2" cy="-74" r="21" />
    <path class="hair" d="${look === 'blue' ? 'M-20-72Q-22-98 4-98 22-96 23-80 8-90-4-82-8-72-20-72Z' : 'M-20-74Q-20-97 4-97 22-96 24-82H36V-77H-10Z'}" />
    <circle class="ink" cx="12" cy="-73" r="2.800" /><path class="smile" d="M6-63Q12-58 17-64" />
  </g>`;
const RUN = 'M-14 0-2-20M12-18 24-4';
const ball = (x: number, y: number) => `
  <g class="ball" transform="translate(${x} ${y})"><circle r="13" /><path class="ink" d="M0-6 6-2 4 5H-4L-6-2Z" /><path class="seams" d="M0-6V-13M6-2 12-5M4 5 8 10M-4 5-8 10M-6-2-12-5" /></g>`;
const GOAL = '<g class="goal" transform="translate(-6 0)"><path class="net" d="M236 150V74L276 92V150M246 78V150M256 82V150M266 87V150M236 96H276M236 114H276M236 132H276" /><path class="posts" d="M236 152V72L278 91V152" /></g>';
const HOOP = '<g class="hoop"><path class="board" d="M262 24H274V80H262Z" /><path class="net" d="M214 68 224 98M226 68 230 98M238 68V98M250 68 246 98M262 68 252 98M217 80H259M222 92H254" /><path class="ring" d="M212 67H262" /><path class="pole" d="M270 80V152" /></g>';
const path = (d: string) => `<path class="way" d="${d}" />`;

/** The whole game in a few pictures. `caps` are the keys for it. */
const STEPS: readonly { title: string; does: readonly (string | ((input: Input) => HTMLElement))[]; drawing: string; caps: (input: Input) => HTMLElement[] }[] = [
  {
    // She starts on the left in blue, and the goal on that side is the one that she must not score in.
    title: 'Score this way!', does: ['Get the ball in over there!'], caps: () => [],
    drawing: `${kid(48, 'blue', 'M-10-46-24-34M10-46 26-40', RUN)}${ball(98, 137)}${[126, 158, 190].map((x) => `<path class="run" d="M${x} 122h11l13 14-13 14h-11l13-14Z" />`).join('')}${GOAL}`,
  },
  {
    title: 'Run to the ball', does: ['Hold', (input) => capFor(input, 'run'), 'to go faster!'], caps: runCaps,
    drawing: `<path class="wind" d="M8 96H34M2 114H30M12 132H36" />${kid(92, 'blue', 'M-10-46-24-34M10-46 26-40', RUN)}${path('M128 118H204')}${ball(236, 136)}`,
  },
  {
    title: 'Feet? Goal!', does: ['Hold it, then let go'], caps: (input) => [capFor(input, 'shoot')],
    drawing: `${GOAL}${kid(66, 'blue', 'M-10-46-26-52M10-46 24-34', 'M-6-18-12 0M8-20 30-12')}${path('M120 128Q170 96 214 110')}${ball(110, 130)}`,
  },
  {
    title: 'Hands? Hoop!', does: ['Flick it up, then throw'], caps: (input) => [capFor(input, 'special'), capFor(input, 'shoot')],
    drawing: `${HOOP}${kid(70, 'blue', 'M-8-48 30-84M10-46 42-82', 'M-6-18-8 0M8-18 10 0')}${path('M124 40Q178-2 230 46')}${ball(108, 60)}`,
  },
  {
    title: 'Take it off them!', does: ['Get close first'], caps: (input) => [capFor(input, 'pass')],
    drawing: `${kid(92, 'blue', 'M-10-46-26-38M10-46 26-50', 'M-10-14-26-2M8-14 46-2')}${ball(156, 137)}${kid(214, 'red', 'M-10-46-24-60M10-46 26-58', RUN, true)}<path class="pop" d="M156 112V98M136 116 127 106M176 116 185 106" />`,
  },
  {
    // Not a list of ten moves: the hints at the bottom left say which one it is.
    title: 'Yellow? Trick!', does: ['Learn them in Practice'], caps: (input) => [capFor(input, 'special'), capFor(input, 'shoot')],
    drawing: `${kid(60, 'blue', 'M-10-46-26-56M10-46 26-56', 'M-6-18-10 0M8-20 26-22')}${kid(160, 'red', 'M-10-46-24-72M10-46 24-72', 'M-6-18-12 0M8-18 14 0')}${path('M88 118Q120 6 196 48T236 128')}${ball(150, 28)}`,
  },
  {
    title: 'Fill the Hype!', does: ['Mix tricks, then go SUPER!'], caps: (input) => [capFor(input, 'special')],
    drawing: `<path class="plate" d="M36 60 60 44H250L240 92H26Z" />${[0, 1, 2, 3, 4].map((i) => `<path class="full" d="M${76 + i * 32} 58h24l-7 22h-24Z" />`).join('')}<path class="zap" d="M58 22 18 78H42L30 116 80 58H54L72 22Z" />${ball(206, 137)}<path class="flame" d="M190 126Q150 122 112 137 150 152 190 148 176 137 190 126Z" />`,
  },
];

/** What to do and which of her keys does it, one picture at a time, over the page that it is opened from. `onTry` is what the last one leads to. */
export function openHowToPlay(root: HTMLElement, { input, onTry, onClose }: { input: Input; onTry(): void; onClose(): void }): () => void {
  let at = 0;
  const card = el('div', { className: 'step' });
  const next = pictureButton('Next', 'right', 'yellow', () => (at < STEPS.length - 1 ? show(at + 1) : answer(onTry)));
  const turn = (by: -1 | 1) => {
    if (!STEPS[at + by]) return;
    show(at + by);
    gameAudio().play('menu-move');
  };
  const [before, after] = [wayOn('left', () => turn(-1)), wayOn('right', () => turn(1))];
  const page = el('section', { className: 'title question how-to', ariaLabel: 'How to play' },
    el('h1', { className: 'dialog-title' }, 'How to play'), el('div', { className: 'middle' }, before.element, card, after.element), next, backButton(input));

  const using = () => `${input.lastUsed()} ${input.padMake()}`;
  let drawnFor = '';
  function draw() {
    const step = STEPS[at];
    if (!step) return;
    drawnFor = using();
    const { title, does, drawing, caps } = step;
    card.innerHTML = `<svg viewBox="0 0 280 170" aria-hidden="true"><path class="grass" d="M-300 118H580V300H-300Z" />${drawing}</svg>`;
    card.append(
      el('div', {}, el('h2', {}, title), el('p', {}, ...does.map((part) => (typeof part === 'string' ? part : part(input))))),
      el('p', { className: 'caps' }, ...caps(input)),
      el('p', { className: 'count' }, `${at + 1} of ${STEPS.length}`));
  }
  function show(to: number) {
    at = to;
    draw();
    replay(card, 'turns');
    const isLast = at === STEPS.length - 1;
    next.innerHTML = icon(isLast ? 'ball' : 'right');
    next.append(isLast ? 'Try it!' : 'Next');
    before.show(at > 0);
    after.show(!isLast);
  }
  show(0);
  root.append(page);

  const close = () => {
    closeMenu();
    page.remove();
  };
  const answer = answerOnce(close);
  const closeMenu = openMenu(page, {
    input, back: () => answer(onClose),
    sideways(way) {
      if (document.activeElement !== next) return false;
      turn(way === 'left' ? -1 : 1);
      return true;
    },
    // Another controller, or the keys after all: then the pictures of the buttons change too.
    isBusy() {
      if (using() !== drawnFor) draw();
      return false;
    },
  });
  return close;
}
