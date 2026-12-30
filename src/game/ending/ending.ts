import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import result from '../../presentation/graphics/result.ts';
import { addGraphic } from '../../presentation/library/graphic.ts';
import { takeLettersOut } from '../../presentation/library/lettering.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { pictureButton } from '../menus/pieces/button.ts';
import type { Icon } from '../menus/pieces/icons.ts';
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
  /** The first one is the big one. */
  choices: readonly { name: string; icon: Icon; onPress(): void }[];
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
  /** Back to where a match is set up. */
  onArcade(): void;
  /** The fanfare is over, so there may be music. */
  onMusic(): void;
  own?: OwnEnding;
}

/** What comes after a match: how it went, the players taking it their own way, and what next: another match or the same again. */
export function createEnding({ stage, menu, input, quality, outcome, mute, ask, onRematch, onArcade, onMusic, own }: EndingOptions) {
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
    // The score and the buttons matter more.
    console.error('The players at the end would not come:', error);
  }

  const choices: OwnEnding['choices'] = own?.choices ?? [{ name: 'New match', icon: 'bolt', onPress: onArcade }, { name: 'Again', icon: 'again', onPress: onRematch }];
  const buttons = choices.map(({ name, icon, onPress }, i) => pictureButton(name, icon, i ? 'purple' : 'yellow', () => {
    closeMenu?.();
    closeMenu = undefined;
    for (const each of buttons) each.disabled = true;
    onPress();
  }));
  for (const each of buttons) each.disabled = true;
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
