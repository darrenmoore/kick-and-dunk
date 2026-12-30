import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import type { Country } from '../../content/country.ts';
import type { ClipId } from '../../presentation/animation/clips.ts';
import { clips } from '../../presentation/animation/clips.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { type CastMember, createShowcase } from '../../presentation/showcase.ts';
import { cameraAt } from '../ending/scene.ts';
import { createTimeline } from '../ending/timeline.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import '../menus/title.css';
import { gameAudio } from '../sound.ts';
import { createBubble } from './bubble.ts';
import { pictureButton } from './buttons.ts';
import './campaign.css';
import { homeSide, kindOf } from './match_plan.ts';
import { flagPicture } from './stamp.ts';

const isClip = (name: string): name is ClipId => Object.hasOwn(clips, name);
export const clipCalled = (name: string): ClipId => (isClip(name) ? name : 'cheer');

/** Beside the captain, under the words. */
const FRIENDS: readonly Omit<CastMember, 'character'>[] = [
  { clip: 'ready', trick: 'cheer', at: { x: 0.92, z: 3.6 }, turn: -0.1, face: 'determined' },
  { clip: 'armsFolded', trick: 'waveHello', at: { x: 2.35, z: 2.5 }, turn: -0.25, face: 'happy' },
];

/** The captain close up in their own arena, with one line to say. Any press goes on to the match, and so does a little time. Only back is back. */
export function createHello({ stage, menu, input, quality, mute, country, gold, onGo, onBack }: {
  stage: HTMLElement; menu: HTMLElement; input: Input; quality: Quality; mute: boolean; country: Country; onGo(): void;
  /** What to do for the gold stamp, once she can. */
  gold?: string;
  /** To the map, if this was the wrong country. */
  onBack(): void;
}) {
  const { captain, people, arena, lines } = homeSide(country);
  const { hello } = country.shows;
  const container = el('div', { className: 'scene shown' });
  stage.append(container);
  const friends = people.filter((each) => each !== captain).slice(0, quality === 'low' ? 1 : 2);
  const timeline = createTimeline();
  let begun = false;
  let age = 0;
  const showcase = createShowcase(container, {
    arena, quality, shine: country.shine, skyFrom: cfg('tour.skyFrom'),
    cast: [{ character: captain, clip: clipCalled(hello), face: 'happy', at: { x: -0.55, z: 5.7 }, turn: 0.2 }, ...friends.flatMap((character, i) => (FRIENDS[i] ? [{ character, ...FRIENDS[i] }] : []))],
    camera: cfg('tour.hello'),
    onFrame(seconds) {
      if (begun) age += seconds;
      timeline.advance(begun ? seconds : 0);
      showcase.look(cameraAt(cfg('tour.hello'), age, isCalm()));
    },
  });

  const sound = (id: string) => mute || gameAudio().play(id);
  const heading = el('h1', { className: 'visiting', innerHTML: flagPicture(country) }, country.name);
  const rule = el('p', { className: 'kind' }, kindOf(country));
  const go = pictureButton('Go!', 'play', 'start', () => leave(onGo));
  const screen = el('section', { className: 'title hello', ariaLabel: `Hello from ${country.name}` }, heading, rule, ...(gold ? [el('p', { className: 'gold-words' }, gold)] : []), go);
  menu.replaceChildren(screen);

  let closeMenu: (() => void) | undefined;
  let isLeaving = false;
  function leave(then: () => void) {
    if (isLeaving) return;
    isLeaving = true;
    closeMenu?.();
    if (then === onGo) go.classList.add('pressed');
    then();
  }

  return {
    ready: showcase.ready,
    begin() {
      begun = true;
      const { bubbleAfterSeconds, goesOnAfterSeconds } = cfg('tour.hello');
      closeMenu = openMenu(screen, { input, back: () => leave(onBack) });
      showcase.play('waveHello', captain.id);
      timeline.in(bubbleAfterSeconds, () => {
        screen.append(createBubble(captain, lines.hello));
        sound('combo');
      });
      timeline.in(bubbleAfterSeconds + 1.3, () => {
        showcase.play(clipCalled(hello), captain.id);
        showcase.setFace('laughing', captain.id);
      });
      timeline.in(goesOnAfterSeconds, () => leave(onGo));
    },
    dispose() {
      isLeaving = true;
      closeMenu?.();
      showcase.dispose();
      container.remove();
      screen.remove();
    },
  };
}
export type Hello = ReturnType<typeof createHello>;
