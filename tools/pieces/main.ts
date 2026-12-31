import { cfg } from '../../src/content/config.ts';
import { team, teamIds } from '../../src/content/lookup.ts';
import { colorOf, teamPicture } from '../../src/game/arcade/pictures.ts';
import { devicePicture, deviceShort } from '../../src/game/input/device_pictures.ts';
import { createInput } from '../../src/game/input/input.ts';
import { openMenu } from '../../src/game/menus/navigate.ts';
import { openAsk } from '../../src/game/menus/pieces/ask.ts';
import { badgeButton, newMark, pictureButton, wayOn } from '../../src/game/menus/pieces/button.ts';
import { choiceCard, doorCard, type Look, markPicked, settingCard } from '../../src/game/menus/pieces/card.ts';
import { openChoices } from '../../src/game/menus/pieces/choices.ts';
import { icon } from '../../src/game/menus/pieces/icons.ts';
import { keyCard } from '../../src/game/menus/pieces/key_card.ts';
import { groupCard, lessonCard } from '../../src/game/menus/pieces/lesson_card.ts';
import { createNameBox } from '../../src/game/menus/pieces/name_box.ts';
import { createNumberBox } from '../../src/game/menus/pieces/number_box.ts';
import { questionPage } from '../../src/game/menus/pieces/page.ts';
import { choiceRow, rows, sliderRow, switchRow } from '../../src/game/menus/pieces/rows.ts';
import { markOpen, tabButton } from '../../src/game/menus/pieces/tabs.ts';
import { createStars } from '../../src/game/training/stars.ts';
import { colorOfPerson } from '../../src/presentation/match/player.ts';
import { byId, el } from '../shared/dom.ts';
import { isPiece, PIECES, type PieceId } from './list.ts';
import './style.css';

const input = createInput();
const menu = byId('menu', HTMLElement);
const LONGEST = 'W'.repeat(cfg('characters.limits.nameLength'));
const nothing = () => {};

let close: () => void = nothing;
/** On a page as the game has them. */
function page(title: string, ...inside: readonly HTMLElement[]) {
  const { element } = questionPage(menu, input, title, el('div', { className: 'pieces' }, ...inside));
  close = openMenu(element, { input });
}
const lookOf = (id: string, name = team(id).label): Look => ({ name, picture: teamPicture(id), color: colorOf(id) });
const kap = (key: string) => el('kbd', {}, key);

const SHOW: Readonly<Record<PieceId, (state: string) => void>> = {
  buttons(state) {
    const [id = ''] = teamIds();
    const fresh = pictureButton('My moves', 'star', 'purple', nothing);
    fresh.append(newMark());
    const all = [pictureButton('Play', 'play', 'yellow', nothing), pictureButton('Again', 'again', 'purple', nothing), badgeButton('Our team', { badge: teamPicture(id), color: colorOf(id) }, 'purple our-team', nothing), fresh];
    for (const button of all) button.disabled = state !== 'Usual';
    page('Buttons', all[0] ?? fresh, el('div', { className: 'in-a-row' }, ...all.slice(1)), el('div', { className: 'in-a-row' }, wayOn('left', nothing).element, wayOn('right', nothing).element));
  },
  cards(state) {
    const cards = teamIds().slice(0, 3).map((id, i) => choiceCard(lookOf(id, state === 'Usual' ? undefined : LONGEST), i === 1, () => cards.forEach((card, at) => markPicked(card, at === i))));
    page('Cards', el('div', { className: 'three' }, ...cards));
  },
  setting(state) {
    const cards = teamIds().slice(0, 2).map((id) => {
      const card = settingCard('Against', nothing);
      card.show(lookOf(id, state === 'Usual' ? undefined : LONGEST));
      return card.element;
    });
    page('Setting cards', el('div', { className: 'two' }, ...cards));
  },
  doors() {
    page('Doors', el('div', { className: 'in-a-row' }, doorCard({ name: 'Sound', words: 'How loud', icon: 'sound' }, nothing), doorCard({ name: 'Playing', words: 'Help and surprises', icon: 'ball' }, nothing)));
  },
  rows(state) {
    let isOn = state !== 'Off';
    const onOff = switchRow({ name: 'Surprises', icon: 'star', words: 'A star, golden hoops and more' }, () => isOn, () => {
      isOn = !isOn;
      onOff.refresh();
    });
    const more = choiceRow({ name: 'Camera', icon: 'ball' }, nothing);
    more.show('From the side');
    onOff.element.disabled = more.element.disabled = state === 'Cannot be changed';
    page('Rows', rows(sliderRow('Music', 'music', 0.7, nothing), onOff.element, more.element));
  },
  tabs(state) {
    const words = state === 'Usual' ? ['Hair', 'Hats', 'Faces', 'Hands and capes'] : state === 'Two people' ? ['Sky', 'Max'] : [LONGEST, LONGEST];
    const tabs: HTMLElement[] = words.map((name, i) => {
      const seat = i ? 'right' : 'left';
      return tabButton({ name, ...(state !== 'Usual' && { person: { color: colorOfPerson(i), picture: devicePicture(seat), words: deviceShort(seat) } }) }, () => markOpen(tabs, i));
    });
    markOpen(tabs, 0);
    page('Tabs', el('nav', { className: 'in-a-row' }, ...tabs));
  },
  boxes(state) {
    const name = createNameBox(state === 'The longest name' ? LONGEST : 'Sky', nothing);
    page('Name and number', el('div', { className: 'in-a-row' }, name.element, createNumberBox(7, cfg('characters.limits.number'), nothing).element));
    if (state === 'Typing') name.element.click();
  },
  keys(state) {
    const held = kap('Space');
    held.classList.toggle('held', state === 'Held down');
    page('Keys', el('div', { className: 'controls keys' },
      keyCard({ id: 'one', name: 'Shoot', caps: [kap('X')], isAsking: state === 'Waiting for a key' }, nothing), keyCard({ id: 'two', name: 'Run faster', caps: [held, kap('Shift')], isAsking: false }, nothing)));
  },
  lessons(state) {
    const how = [{ isNext: false, isLearnt: true }, { isNext: true, isLearnt: false }, { isNext: false, isLearnt: false }];
    const cards = how.map((each, i) => (state === 'Groups'
      ? groupCard({ ...each, picture: icon('ball'), name: 'First steps', words: 'Run, pass and shoot', sign: icon('star'), count: `${10 - 5 * i} of 10` }, nothing)
      : lessonCard({ ...each, cap: kap('C'), name: 'Flick it up', stars: createStars([3, 1, 0][i] ?? 0) }, nothing)));
    page('Lessons', el('div', { className: state === 'Groups' ? 'two' : 'three' }, ...cards));
  },
  ask(state) {
    const again = { icon: 'again', onPress: () => show() } as const;
    openAsk(menu, { input, question: `Take ${state === 'Usual' ? 'Sky' : LONGEST} FC away?`, words: 'You cannot get it back.', yes: { name: 'Keep it', ...again }, other: { name: 'Take away', ...again }, onBack: () => show() });
  },
  choices(state) {
    const many = { Three: 3, Six: 6, Twelve: 12 }[state] ?? 3;
    const ids = teamIds();
    const options = Array.from({ length: many }, (_, i) => {
      const id = ids[i % ids.length] ?? '';
      return { id: String(i), ...lookOf(id, state === 'The longest name' ? LONGEST : undefined) };
    });
    const { element } = questionPage(menu, input, '');
    element.replaceChildren();
    openChoices(element, { input, question: 'Which one?', options, picked: '1', onLook: nothing, onPick: () => show(), onBack: () => show() });
  },
};

/** The address says which one: #rows?On */
function show() {
  close();
  close = nothing;
  const [id = '', state = ''] = decodeURIComponent(location.hash.slice(1)).split('?');
  const wanted = isPiece(id) ? id : 'buttons';
  const states: readonly string[] = PIECES[wanted].states;
  SHOW[wanted](states.includes(state) ? state : states[0] ?? '');
}
window.addEventListener('hashchange', show);
show();
