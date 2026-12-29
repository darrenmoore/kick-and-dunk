import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import result from '../../presentation/graphics/result.ts';
import { addGraphic } from '../../presentation/library/graphic.ts';
import { takeLettersOut } from '../../presentation/library/lettering.ts';
import { ICONS as TOUR_ICONS } from '../campaign/icons.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { gameNumber } from '../saved/game_number.ts';
import { settings } from '../settings.ts';
import { gameAudio } from '../sound.ts';
import '../menus/title.css';
import './ending.css';
import type { Outcome } from './outcome.ts';
import type { Party } from './party.ts';
import { planEnding } from './plan.ts';
import { createEndingScene, type EndingScene } from './scene.ts';
import { type Part, readSeen, writeSeen } from './seen.ts';
import { createTimeline } from './timeline.ts';

/** Both 24 by 24. */
const ICONS = {
  again: '<path d="M12 3a9 9 0 0 1 7.6 4.200L22 5v7.500h-7.500l2.600-2.700A5.600 5.600 0 0 0 6.700 10H3.200A9 9 0 0 1 12 3ZM12 21a9 9 0 0 1-7.600-4.200L2 19v-7.500h7.500l-2.600 2.700A5.600 5.600 0 0 0 17.300 14h3.500A9 9 0 0 1 12 21Z" />',
  home: '<path d="M12 2 1.500 11.500 3.500 13.700 5 12.400V21.500H10V15h4v6.500h5V12.400l1.500 1.300 2-2.200Z" />',
};

/** A stall is not made up for, or everything that waited would happen at once. */
const LONGEST_FRAME = 0.1;

/** An ending of another kind: somewhere else, with its own party and buttons, as after a match of the campaign. */
export interface OwnEnding {
  arena: Arena;
  /** How wet its floor is, and the camera its scenery is hung for: see `createShowcase()`. */
  shine: number;
  skyFrom: Arena['camera'];
  party: Party;
  /** The big words. Left out, some that suit the match. */
  words?: string;
  /** How many of the other side may be there. */
  others: number;
  /** The first one is the big one. `icon` is the inside of an SVG 24 by 24. */
  choices: readonly { name: string; icon: string; onPress(): void }[];
  listenAfterSeconds: number;
  /** Whatever else is on this page, as it comes into sight. */
  begin(screen: HTMLElement, later: (seconds: number, run: () => void) => void): void;
}

interface EndingOptions {
  /** Where the players go, and where the card and buttons do. */
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  quality: Quality;
  outcome: Outcome;
  mute: boolean;
  /** What the address wants to see, such as `party`. Such an ending is only looked at, so nothing is remembered of it. */
  ask?: (part: Part) => string | null;
  onRematch(): void;
  /** Back to where this match was set up. Left out, there is no button for it. */
  onArcade?(): void;
  onMainMenu(): void;
  /** The fanfare is over, so there may be music. */
  onMusic(): void;
  own?: OwnEnding;
}

/** What comes after a match: how it went, the players taking it their own way, and Rematch. */
export function createEnding({ stage, menu, input, quality, outcome, mute, ask, onRematch, onArcade, onMainMenu, onMusic, own }: EndingOptions) {
  const timeline = createTimeline();
  const before = readSeen(localStorage);
  const usual = planEnding(outcome, before, { luck: Date.now(), ask });
  const plan = own ? { ...usual, party: own.party, words: own.words ?? usual.words } : usual;
  // The party that was chosen has not been seen if there was another one.
  if (!ask) writeSeen(localStorage, own ? { ...usual.seen, lately: { ...usual.seen.lately, party: before.lately.party } } : usual.seen);
  let scene: EndingScene | undefined;
  try {
    scene = createEndingScene(stage, {
      outcome, plan, own, quality, timeline, settings: settings.get,
      onSound: (id) => mute || gameAudio().play(id),
    });
  } catch (error) {
    // The score and Rematch matter more.
    console.error('The players at the end would not come:', error);
  }

  const button = (name: string, icon: string, className: string, onPress: () => void) => {
    const made = el('button', { type: 'button', className, disabled: true });
    made.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
    made.append(name);
    made.addEventListener('click', () => {
      closeMenu?.();
      closeMenu = undefined;
      for (const each of buttons) each.disabled = true;
      onPress();
    });
    return made;
  };
  const choices = own?.choices ?? [{ name: 'Rematch', icon: ICONS.again, onPress: onRematch }, ...(onArcade ? [{ name: 'Arcade', icon: TOUR_ICONS.bolt, onPress: onArcade }] : []), { name: 'Main menu', icon: ICONS.home, onPress: onMainMenu }];
  const buttons = choices.map(({ name, icon, onPress }, i) => button(name, icon, i ? 'home' : 'start', onPress));
  const layer = el('div', { className: 'layer' });
  const screen = el('section', { className: 'title ending', ariaLabel: 'Full time' }, layer, el('div', { className: 'choices' }, ...buttons), gameNumber(outcome.game));
  screen.dataset.ending = outcome.result.ending;
  /** Space and the gamepad's button are for running and passing too, and she may not have noticed yet that it is over. */
  let isTapping = true;
  let listeningSince = Infinity;
  // A key that is still down from the match says so again and again, which would press the button.
  screen.addEventListener('keydown', (event) => (event.repeat || (event.key === ' ' && isTapping)) && event.preventDefault(), { capture: true });
  menu.replaceChildren(screen);

  let closeMenu: (() => void) | undefined;
  function listen() {
    for (const each of buttons) each.disabled = false;
    screen.classList.add('listening');
    input.startFresh();
    listeningSince = performance.now();
    closeMenu = openMenu(screen, { input, isBusy: () => isTapping });
  }

  let frame = 0;
  let last = 0;
  function look(now: number) {
    frame = requestAnimationFrame(look);
    const { quietSeconds, mostSeconds } = cfg('ending.stillTapping');
    const rested = now - input.pressedAt() > quietSeconds * 1000;
    if (now > listeningSince && (rested || now - listeningSince > mostSeconds * 1000)) isTapping = false;
    timeline.advance(Math.min(LONGEST_FRAME, (now - last) / 1000));
    last = now;
  }

  return {
    /** Keep something in front until then. */
    ready: scene?.ready ?? Promise.resolve(),
    /** Call it as it comes into sight. */
    begin() {
      scene?.begin();
      timeline.in(cfg('ending.cardAfterSeconds'), () => {
        addGraphic(layer, result).show({ ...outcome.result, words: plan.words, memory: plan.remember });
        if (!mute) gameAudio().play(plan.fanfare);
      });
      own?.begin(screen, timeline.in);
      timeline.in(own?.listenAfterSeconds ?? cfg('ending.listenAfterSeconds'), listen);
      timeline.in(cfg('ending.musicAfterSeconds'), onMusic);
      last = performance.now();
      frame = requestAnimationFrame(look);
    },
    dispose() {
      cancelAnimationFrame(frame);
      closeMenu?.();
      scene?.dispose();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
export type Ending = ReturnType<typeof createEnding>;
