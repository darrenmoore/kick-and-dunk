import { el } from '../../../tools/shared/dom.ts';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { clipCalled } from '../campaign/hello.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { createShowcase, type View } from '../../presentation/showcase.ts';
import type { Input } from '../input/input.ts';
import { createLiveCaps } from '../input/key_caps.ts';
import { openMenu } from '../menus/navigate.ts';
import { backButton } from '../menus/pieces/back.ts';
import { pictureButton } from '../menus/pieces/button.ts';
import { icon, isIcon } from '../menus/pieces/icons.ts';
import '../menus/title.css';
import { nightStreet } from '../night_street.ts';
import { gameAudio } from '../sound.ts';
import { type Lesson, lessons } from './course.ts';
import { openHowToPlay } from './how_to_play.ts';
import type { KeptLearnt } from './kept.ts';
import { createStars } from './stars.ts';
import { travel, zoom } from './travel.ts';
import { STARS } from './turns.ts';
import './training.css';

/**
 * The coach on one side and four big cards on the other. One of them opens its own lessons, and nothing else, so that there is never much to read.
 * Whatever comes next is yellow and chosen already.
 */
export function createPracticeScreen({ stage, menu, input, quality, mute, coach, kept, from, onLesson, onFree, onHome }: {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  quality: Quality;
  mute: boolean;
  coach: Character;
  kept: KeptLearnt;
  /** The lesson she comes back from. */
  from?: string;
  onLesson(lesson: Lesson): void;
  /** The pitch to herself. */
  onFree(): void;
  onHome(): void;
}) {
  const container = el('div', { className: 'scene shown' });
  stage.append(container);
  const { clip, at, turn, camera, inside } = cfg('training.screen');
  /** How far the camera has gone in, from 0 to 1: a little nearer while she is in a group. */
  let near = 0;
  const showcase = createShowcase(container, {
    arena: nightStreet(), quality, camera, cast: [{ character: coach, clip: clipCalled(clip), trick: 'waveHello', face: 'happy', at, turn }],
    onFrame(seconds) {
      const to = open === undefined ? 0 : 1;
      if (near === to) return;
      const most = isCalm() ? 1 : (seconds * 1000) / cfg('training.screen.enterMs');
      near += Math.max(-most, Math.min(most, to - near));
      showcase.look(viewAt(near * near * (3 - 2 * near)));
    },
  });
  function viewAt(share: number): View {
    const mix = (from: number, to: number) => from + (to - from) * share;
    const spot = (from: View['target'], to: View['target']) => ({ x: mix(from.x, to.x), y: mix(from.y, to.y), z: mix(from.z, to.z) });
    return { position: spot(camera.position, inside.position), target: spot(camera.target, inside.target), fieldOfView: mix(camera.fieldOfView, inside.fieldOfView) };
  }

  /** Which lessons are there to see, or none while she chooses between the groups. */
  let open: string | undefined;
  const { stars } = kept.now();
  const all = lessons();
  const next = all.find(({ id }) => (stars[id] ?? 0) < STARS);
  let closeMenu: (() => void) | undefined;
  let isLeaving = false;
  function leave(then: () => void) {
    if (isLeaving) return;
    isLeaving = true;
    closeMenu?.();
    then();
  }

  const caps = createLiveCaps(input);
  const cards = new Map(all.map((lesson) => {
    const card = el('button', { type: 'button', className: 'lesson-card' }, caps.cap(lesson.button), el('b', {}, lesson.name), createStars(stars[lesson.id] ?? 0));
    card.classList.toggle('next', lesson === all.find((each) => each.group === lesson.group && (stars[each.id] ?? 0) < STARS));
    card.classList.toggle('learnt', (stars[lesson.id] ?? 0) >= STARS);
    card.addEventListener('click', () => leave(() => {
      zoom(page, card, 'gone');
      onLesson(lesson);
    }));
    return [lesson.id, card] as const;
  }));
  const isLearnt = ({ id }: Lesson) => (stars[id] ?? 0) >= STARS;
  const title = el('h1', { className: 'dialog-title' });
  const list = el('div', { className: 'cards' });
  const says = el('p');
  const bubble = el('div', { className: 'coach-says speaks' }, el('strong', {}, coach.name), says);
  const free = pictureButton('Just play', 'play', 'purple', () => leave(() => {
    zoom(page, free, 'gone');
    onFree();
  }));
  const how = pictureButton('How to play', 'book', 'purple', () => showHow());
  const others = el('div', { className: 'others' }, free, how);
  const page = el('div', { className: 'lessons' }, title, list, others);
  const screen = el('section', { className: 'title practice', ariaLabel: 'Practice' }, bubble, page, backButton(input));

  const groups = new Map(Object.entries(cfg('training.groups')).map(([name, { icon: picture, about }]) => {
    const inIt = all.filter(({ group }) => group === name);
    const many = inIt.reduce((sum, { id }) => sum + Math.min(STARS, stars[id] ?? 0), 0);
    const count = el('span', { className: 'count' });
    count.innerHTML = icon('star');
    count.append(`${many} of ${inIt.length * STARS}`);
    const card = el('button', { type: 'button', className: 'group-card' });
    card.innerHTML = isIcon(picture) ? icon(picture) : '';
    card.append(el('b', {}, name), el('small', {}, about), count);
    card.classList.toggle('next', next?.group === name);
    card.classList.toggle('learnt', inIt.every(isLearnt));
    card.addEventListener('click', () => goInto(name, card));
    return [name, card] as const;
  }));

  function show(name: string, columns: number, cardsToShow: readonly HTMLElement[], words: string) {
    title.textContent = name;
    list.style.setProperty('--columns', String(columns));
    list.replaceChildren(...cardsToShow);
    says.textContent = words;
    others.hidden = open !== undefined;
  }
  function showGroups() {
    const last = open;
    open = undefined;
    show('Practice', 2, [...groups.values()], !next ? 'You know every trick! Amazing!' : Object.keys(stars).length ? 'Good to see you! What next?' : "Hi! Let's learn some tricks!");
    groups.get(last ?? next?.group ?? '')?.focus();
  }
  function showGroup(name: string, chosen?: string) {
    const inIt = all.filter(({ group }) => group === name);
    open = name;
    show(name, inIt.length > 4 ? 3 : 2, inIt.map(({ id }) => cards.get(id)!), 'Pick one! I will show you.');
    cards.get(inIt.find((lesson) => !isLearnt(lesson))?.id ?? chosen ?? inIt[0]?.id ?? '')?.focus();
  }
  /** Through the card, as if the lessons were in it. */
  function goInto(name: string, card: HTMLElement) {
    travel(page, card, 'in', () => showGroup(name));
  }
  /** Out of it again, to where that card is among the others. */
  function goOut() {
    const card = groups.get(open ?? '');
    if (card) travel(page, card, 'out', showGroups);
    else showGroups();
  }
  const listen = () => openMenu(screen, { input, back: () => (open === undefined ? leave(onHome) : goOut()) });
  let closeHow: (() => void) | undefined;
  /** The whole game in a few pictures, over this page. The last one leads to the first lessons. */
  function showHow() {
    if (isLeaving) return;
    closeMenu?.();
    screen.inert = true;
    const goOn = (then: () => void) => () => {
      closeHow = undefined;
      screen.inert = false;
      closeMenu = listen();
      then();
    };
    const [first] = groups;
    closeHow = openHowToPlay(menu, { input, onClose: goOn(() => how.focus()), onTry: goOn(() => first && goInto(...first)) });
  }
  const cameFrom = all.find(({ id }) => id === from);
  if (cameFrom) showGroup(cameFrom.group);
  else showGroups();
  menu.replaceChildren(screen);
  let frame = 0;
  const look = () => {
    caps.refresh();
    frame = requestAnimationFrame(look);
  };

  return {
    ready: showcase.ready,
    begin() {
      look();
      closeMenu = listen();
      if (cameFrom) showGroup(cameFrom.group, from);
      else showGroups();
      showcase.play('waveHello', coach.id);
      if (!mute) gameAudio().play('combo');
    },
    dispose() {
      isLeaving = true;
      cancelAnimationFrame(frame);
      closeHow?.();
      closeMenu?.();
      showcase.dispose();
      container.remove();
      screen.remove();
    },
  };
}
export type PracticeScreen = ReturnType<typeof createPracticeScreen>;
