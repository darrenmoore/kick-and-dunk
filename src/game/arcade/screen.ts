import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import { isOwnTeam, matchType, pitchSize, team } from '../../content/lookup.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { createLettering, isCalm, takeLettersOut } from '../../presentation/library/lettering.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { backButton } from '../menus/pieces/back.ts';
import { pictureButton, replay } from '../menus/pieces/button.ts';
import { iconPicture, settingCard } from '../menus/pieces/card.ts';
import { openChoices, type Option } from '../menus/pieces/choices.ts';
import { overPage } from '../menus/pieces/page.ts';
import '../menus/title.css';
import { perSide, type Plan } from '../setup.ts';
import { gameAudio } from '../sound.ts';
import './arcade.css';
import { type Choice, choices, type KeptChoice, type Reel, REELS, surprise, withTeam } from './choice.ts';
import { arenaPicture, colorOf, kindPicture, levelName, levelPicture, sizePicture, teamPicture } from './pictures.ts';
import { homeOf, planArcade } from './plan.ts';
import { spinReels } from './reels.ts';
import { createArcadeScene } from './scene.ts';
import { setTwo, twoNow, WAYS } from './two.ts';

/** What there is to choose, one card each. A new one is an entry here and a field in `Choice`. */
interface Part {
  id: Exclude<keyof Choice, 'people'> | 'way';
  label: string;
  question: string;
  /** One of the three beside each other. The rest is behind More. */
  isMain(): boolean;
  /** Asked again each time, because some of it depends on what else is chosen. */
  options(): readonly Option[];
  now(choice: Choice): string;
  with(choice: Choice, id: string): Choice;
}

/** Letters this long still fit at the full size. */
const FULL_SIZE_LETTERS = 6;
/** After the last reel, long enough to see what came out. */
const LOOK_MS = 420;

interface ArcadeScreenOptions {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  address: URLSearchParams;
  quality: Quality;
  mute: boolean;
  kept: KeptChoice;
  onPlay(plan: Plan): void;
  /** To who is playing. */
  onBack(): void;
}

/** The match on one screen: three cards, PLAY, which is chosen already, and everything else behind More. Who plays is asked before: people.ts. */
export function createArcadeScreen({ stage, menu, input, address, quality, mute, kept, onPlay, onBack }: ArcadeScreenOptions) {
  let choice = kept.now();
  /** The same, or what it would be with whatever the ring is on. That is what the page shows. */
  let seen = choice;
  /** What there is to pick from, which depends on whose team is hers. */
  let all = choices(seen.team);
  /** The match as it is chosen now. */
  const planNow = (from: Choice = seen) => planArcade(from, address, twoNow());
  const sound = (id: string, options?: { strength?: number; step?: number }) => mute || gameAudio().play(id, options);

  const plain = (id: Exclude<keyof Choice, 'people' | 'team'>) => ({ now: (from: Choice) => from[id], with: (from: Choice, to: string): Choice => ({ ...from, [id]: to }) });
  const words = cfg('arcade.words');
  const stylesSay: Readonly<Record<string, string>> = cfg('difficulty.says');
  const aSide = (id: string) => `${perSide(matchType(id).playersPerSide, twoNow())} a side`;
  const always = () => true;
  const never = () => false;
  const parts: readonly Part[] = [
    { id: 'place', label: 'Where', question: 'Where do you play?', isMain: always, options: () => all.place.map((arena) => ({ id: arena.id, name: arena.name, picture: arenaPicture(arena), wide: true })), ...plain('place') },
    { id: 'kind', label: 'Match', question: 'What kind of match?', isMain: always, options: () => all.kind.map((id) => ({ id, name: matchType(id).label, words: `${matchType(id).blurb} ${aSide(id)}`, picture: kindPicture(id, all.kind, twoNow()) })), ...plain('kind') },
    // Not part of the choice that is kept: only for as long as two people are here.
    { id: 'way', label: 'How', question: 'How do you two play?', isMain: () => twoNow() !== undefined, options: () => WAYS.map((way) => ({ ...way, picture: iconPicture(way.id === 'against' ? 'bolt' : 'two') })), now: () => twoNow() ?? '', with: (from) => from },
    { id: 'against', label: 'Against', question: 'Who do you play?', isMain: () => twoNow() === undefined, options: () => all.against.map((id) => ({ id, name: team(id).label, words: stylesSay[homeOf(id)?.id ?? ''] ?? words.anyStyle, picture: teamPicture(id), color: colorOf(id) })), ...plain('against') },
    { id: 'level', label: 'How hard', question: 'How good are they?', isMain: never, options: () => all.level.map((id) => ({ id, name: levelName(id), words: words.levels[id], picture: levelPicture(id) })), ...plain('level') },
    { id: 'size', label: 'Pitch size', question: 'How big is the pitch?', isMain: never, options: () => all.size.map((id) => ({ id, name: pitchSize(id).label, words: pitchSize(id).blurb, picture: sizePicture(id) })), ...plain('size') },
    { id: 'team', label: 'Our team', question: 'Which team is yours?', isMain: never, options: () => all.team.map((id) => ({ id, name: team(id).label, picture: teamPicture(id), color: colorOf(id) })), now: (from) => from.team, with: withTeam },
  ];
  /** Those there are something to choose in now. */
  const partsNow = () => parts.filter(({ id }) => (id !== 'way' || twoNow() !== undefined) && (id !== 'team' || !isOwnTeam(seen.team)));
  const partCalled = (id: Part['id']): Part => parts.find((part) => part.id === id)!;
  const chosenOf = (part: Part): Option | undefined => part.options().find(({ id }) => id === part.now(seen));

  const versus = el('h1', { className: 'versus' });
  const cards = new Map(parts.map((part) => [part, settingCard(part.label, () => openPart(part))] as const));
  const middle = el('div', { className: 'settings-middle' });
  const sweep = el('i', { className: 'sweep', ariaHidden: 'true' });
  const play = pictureButton('Play', 'play', 'yellow', () => start());
  const more = pictureButton('More', 'plus', 'purple more-choices', () => openMore());
  const luck = pictureButton('Surprise me!', 'dice', 'purple surprise', () => {
    closeOver?.();
    comeBack(play);
    void spin();
  });
  const back = backButton(input);
  // First in the document is what the menu chooses first.
  const screen = el('section', { className: 'title arcade-setup', ariaLabel: 'Arcade' }, sweep, play, versus, middle, more, back);
  menu.replaceChildren(screen);

  let reels: ReturnType<typeof spinReels> | undefined;
  let isLeaving = false;
  let closeMenu: (() => void) | undefined;
  /** Whatever is open over the page: the choices of a card, or More. */
  let closeOver: (() => void) | undefined;

  const scene = createArcadeScene(stage, {
    quality, plan: planNow(), mood: all.level.indexOf(choice.level),
    onLand(isFront) { sound(isFront ? 'dunk' : 'bounce', { strength: isFront ? 0.35 : 0.5 }); },
    onArena() { if (!isCalm()) replay(sweep, 'goes'); },
  });

  function showNames(land: boolean) {
    takeLettersOut(versus);
    const { cast, mine, people: [, second], teams: [ours = seen.team, theirs = seen.against] } = planNow();
    const nameOf = (id?: string) => cast.find((each) => each.id === id)?.name ?? '';
    const named = (name: string, color: string, className: string) => {
      const lettering = createLettering([{ text: name, tone: 'own' }], { edge: color, pixelsPerEm: 100 });
      lettering.element.style.fontSize = `${Math.min(1, FULL_SIZE_LETTERS / name.length)}em`;
      if (land && !isCalm()) lettering.land(22);
      return el('span', { className }, lettering.element);
    };
    const vs = createLettering([{ text: 'vs', tone: 'gold' }], { edge: '#8a2be2', pixelsPerEm: 100 });
    // Somebody with a team of their own is that team. Two people on one side are named, so that both of them are in it.
    const both = twoNow() === 'together' ? `${nameOf(mine)} + ${nameOf(second)}` : isOwnTeam(ours) ? team(ours).label : nameOf(mine);
    const across = twoNow() === 'against' && !isOwnTeam(theirs) ? nameOf(second) : team(theirs).label;
    versus.replaceChildren(
      named(both, colorOf(ours), 'mine'), el('span', { className: 'vs' }, vs.element), named(across, colorOf(theirs), 'theirs'));
    versus.ariaLabel = `${both} against ${across}`;
  }

  function showCard(part: Part) {
    const option = chosenOf(part);
    if (!option) return;
    // Every card says equally much. The words are there when it is open.
    const { name, picture, color, wide } = option;
    const look = { name: WAYS.find(({ id }) => id === option.id)?.short ?? name, picture, color, wide };
    const card = cards.get(part);
    card?.show(look);
    card?.element.style.setProperty('--letters', String(look.name.length));
  }
  function showCards() {
    partsNow().forEach(showCard);
    middle.replaceChildren(...partsNow().filter((part) => part.isMain()).map((part) => cards.get(part)!.element));
  }
  const steer = () => reels !== undefined;

  /** The page itself steps back while something is open over it. */
  function giveWay() {
    closeMenu?.();
    closeMenu = undefined;
    screen.classList.add('asking');
  }
  function comeBack(to: HTMLElement) {
    closeOver = undefined;
    screen.classList.remove('asking');
    closeMenu = openMenu(screen, { input, steer, back: () => leave(onBack) });
    to.focus();
  }
  /** Whatever is not one of the three cards, for somebody who wants it. */
  function openMore(from?: HTMLElement) {
    if (reels || isLeaving || closeOver) return;
    giveWay();
    const shown = partsNow().filter((part) => !part.isMain()).map((part) => cards.get(part)!.element);
    const toPlay = () => {
      close();
      comeBack(more);
    };
    const panel = overPage(input, 'More', el('div', { className: 'pick-one more-panel' }, el('h2', { className: 'dialog-title' }, 'More'), el('div', { className: 'more-cards' }, ...shown), luck));
    screen.append(panel);
    const closePanel = openMenu(panel, { input, back: toPlay });
    (from ?? shown[0])?.focus();
    function close() {
      closePanel();
      panel.remove();
    }
    closeOver = close;
  }

  /** All there is for one card. The players and the arena behind it change with the ring, and only a press keeps it. */
  function openPart(part: Part) {
    if (reels || isLeaving) return;
    const card = cards.get(part)?.element ?? play;
    const isInMore = !part.isMain();
    // Only from More is something open already.
    if (closeOver && !isInMore) return;
    closeOver?.();
    closeOver = undefined;
    giveWay();
    const goBack = () => {
      if (!isInMore) return comeBack(card);
      closeOver = undefined;
      openMore(card);
    };
    closeOver = openChoices(screen, {
      input, question: part.question, options: part.options(), picked: part.now(choice),
      onLook: (id) => look(part, part.with(choice, id)),
      onBack() {
        look(part, choice);
        goBack();
      },
      onPick(id) {
        if (part.id === 'way') {
          setTwo(WAYS.find((way) => way.id === id)?.id);
          showNames(true);
          scene.show(planNow());
          sound('dodge');
        }
        look(part, part.with(choice, id));
        if (choice !== seen) {
          choice = seen;
          kept.set(choice);
          sound('dodge');
        }
        showCards();
        goBack();
      },
    });
  }
  function look(part: Part, next: Choice) {
    if (part.now(next) === part.now(seen) || isLeaving) return;
    seen = next;
    all = choices(seen.team);
    if (part.id === 'team' || part.id === 'against') showNames(true);
    scene.show(planNow());
    if (part.id === 'level') scene.setMood(all.level.indexOf(seen.level));
  }

  /** Three reels: whom, where and what kind of match. What comes out is known, and kept, before they begin to turn. */
  async function spin() {
    if (reels || isLeaving) return;
    const before = choice;
    const to = surprise(before, Math.random);
    kept.set(to);
    screen.classList.add('spinning');
    sound('perfect');
    let step = 0;
    const setups = REELS.map((reel) => {
      const options = partCalled(reel).options();
      const last = options.find(({ id }) => id === to[reel]);
      const color = last?.color;
      return { all: options.map(({ picture }) => picture), last: last?.picture ?? '', colors: options.map((each) => each.color ?? ''), ...(color ? { lastColor: color } : {}) };
    });
    let arenaMayCome = () => {};
    const whenItStops = new Promise<void>((done) => { arenaMayCome = done; });
    const its = spinReels(screen, setups, {
      onTick: () => sound('menu-move'),
      onStop(i) {
        const reel: Reel | undefined = REELS[i];
        if (!reel || isLeaving) return;
        choice = seen = { ...choice, [reel]: to[reel] };
        showCard(partCalled(reel));
        sound('combo', { step: step++ * 2 });
        if (reel === 'against') {
          showNames(true);
          // Its new arena is being made meanwhile, and waits for its own reel.
          scene.show(planNow({ ...choice, place: to.place }), whenItStops);
        }
        if (reel === 'place') arenaMayCome();
        if (reel === 'kind') scene.show(planNow());
      },
    });
    reels = its;
    await its.done;
    arenaMayCome();
    if (isLeaving) return;
    scene.cheer();
    sound('crowd-wow');
    await new Promise((done) => setTimeout(done, isCalm() ? LOOK_MS * 2 : LOOK_MS));
    await its.putAway();
    reels = undefined;
    screen.classList.remove('spinning');
    if (!isLeaving) replay(play, 'offers');
  }

  function leave(then: () => void) {
    if (isLeaving) return;
    isLeaving = true;
    closeMenu?.();
    closeMenu = undefined;
    then();
  }
  function start() {
    // In the middle of a spin, she plays what comes out of it.
    choice = seen = kept.now();
    leave(() => {
      sound('crowd-cheer');
      scene.cheer();
      play.classList.add('pressed');
      onPlay(planNow());
    });
  }

  showCards();
  showNames(false);

  return {
    ready: scene.ready,
    /** Call it as it comes into sight. */
    begin() {
      showNames(true);
      scene.begin();
      closeMenu = openMenu(screen, { input, steer, back: () => leave(onBack) });
    },
    dispose() {
      isLeaving = true;
      closeMenu?.();
      closeOver?.();
      void reels?.putAway(true);
      scene.dispose();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
export type ArcadeScreen = ReturnType<typeof createArcadeScreen>;
