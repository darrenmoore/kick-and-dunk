import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import { type ControlAction, namesIn } from '../../core/input.ts';
import { colorOfPerson } from '../../presentation/match/player.ts';
import { deviceName, devicePicture } from '../input/device_pictures.ts';
import type { Input, MenuAction, Seat } from '../input/input.ts';
import { keyCap, padCap } from '../input/key_caps.ts';
import { sideOf } from '../input/names.ts';
import { TOGETHER } from '../input/seats.ts';
import { pictureButton } from '../menus/pieces/button.ts';
import { markPicked } from '../menus/pieces/card.ts';
import { questionPage } from '../menus/pieces/page.ts';
import { faceCard, newCard, profileFaces } from '../profiles/faces.ts';
import { profiles } from '../profiles/profiles.ts';
import { gameAudio } from '../sound.ts';

const ON_KEYS: Readonly<Record<string, MenuAction>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'pick', ' ': 'pick', Backspace: 'back' };
/** What somebody's own keys do here. Each has only their half when they share a keyboard, so nobody needs Enter or the arrows. */
const THEIR_KEYS: Readonly<Partial<Record<ControlAction, MenuAction>>> = { up: 'up', down: 'down', left: 'left', right: 'right', pass: 'pick', shoot: 'pick', special: 'pick', run: 'pick', pause: 'back' };
const COLUMNS = 3;
/** Long enough to see that both are there. */
const GO_MS = 800;

/**
 * One screen in two halves. Each person presses something on what they want to play on, and picks their face with the same. Nobody can pick a
 * face that is taken, and when both have one it goes on by itself. If what they had last time is still there, they have it already.
 */
export function openJoin(menu: HTMLElement, { input, mute, onDone, onNew, onBack }: {
  input: Input; mute: boolean; onDone(first: string, second: string): void; onNew(): void; onBack(): void;
}): void {
  const sound = (id: string) => mute || gameAudio().play(id);
  const all = profiles.all();
  const last = profiles.last();
  const faces = profileFaces(all);
  /** One place more than there are people is "New player". */
  const places = all.length + Number(profiles.mayAdd());

  const halves = [0, 1].map((i) => {
    const begin = all.findIndex(({ id }) => id === last[i]?.id);
    const says = el('p', { className: 'says' });
    const hands = el('p', { className: 'hands' });
    const wait = el('p', { className: 'wait' });
    const cards = [...all.map((one) => {
      const card = faceCard(one, faces.get(one.id), false, () => {});
      // Seen while the other person has them.
      card.append(el('b', { className: 'is-taken' }, 'Taken'));
      return card;
    }), ...(profiles.mayAdd() ? [newCard(() => {})] : [])];
    const grid = el('div', { className: 'faces' }, ...cards);
    const element = el('div', { className: 'half', role: 'group', ariaLabel: `Player ${i + 1}` }, el('h2', {}, `Player ${i + 1}`), hands, wait, grid, says);
    element.style.setProperty('--person', colorOfPerson(i));
    return { element, says, hands, wait, cards, grid, at: begin < 0 ? i : begin, picked: undefined as string | undefined, seat: undefined as Seat | undefined };
  });
  type Half = (typeof halves)[number];
  const otherOf = (half: Half) => halves.find((each) => each !== half);
  const isTaken = (half: Half, place: number) => all[place] !== undefined && otherOf(half)?.picked === all[place]?.id;

  const line = el('p', { className: 'line', role: 'status' });
  const others = pictureButton('', undefined, 'purple others', () => askAgain());
  const { element: page } = questionPage(menu, input, 'Who is playing?', el('div', { className: 'halves' }, ...halves.map(({ element }) => element)), line, others);
  /** Both have something to play on, now or from the last time. Then Back asks for that again first. */
  const isSeated = () => halves.every(({ seat }) => seat !== undefined);

  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  function close() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    input.seats.stopAsking();
    input.setInMenu(false);
  }
  function leave(then: () => void) {
    close();
    then();
  }
  const goBack = () => {
    sound('menu-back');
    leave(onBack);
  };

  /** Both say again what they want to play on. */
  function askAgain() {
    sound('menu-back');
    for (const half of halves) half.seat = half.picked = undefined;
    input.seats.ask();
    show();
  }
  const personOf = (half: Half) => halves.indexOf(half);
  const keysOf = (half: Half) => ({ lastUsed: () => 'keyboard' as const, padMake: input.padMake, keyboard: input.keyboardOf(personOf(half), half.seat), gamepad: input.gamepad });

  /** What to press to choose, for somebody whose keys are not the arrows and Enter. */
  function capsOf(half: Half): HTMLElement[] {
    if (half.seat !== 'left' && half.seat !== 'right') return [];
    const hands = keysOf(half);
    return (['left', 'right', 'pass'] as const).flatMap((action) => hands.keyboard.bindings()[action].slice(0, 1).map((key) => keyCap(hands, key)));
  }

  /** Whoever is asked second sees which half of the keyboard is still free. */
  function waitText(isAsked: boolean): (HTMLElement | string)[] {
    const first = halves[0]?.seat;
    if (!isAsked) return ['Then you!'];
    if (first !== 'left' && first !== 'right') return ['Press any button!'];
    const picture = el('span', { className: 'free' });
    picture.innerHTML = devicePicture(first === 'left' ? 'right' : 'left');
    return [picture, 'Press a key on this side!', el('small', {}, 'or a button on a controller')];
  }

  function show() {
    const joined = halves.filter(({ seat }) => seat !== undefined).length;
    halves.forEach((half, i) => {
      const { element, seat, picked, says, hands, wait, grid, cards, at } = half;
      const isHere = seat !== undefined;
      const isLost = isHere && !input.isThere(seat);
      element.classList.toggle('joined', isHere);
      element.classList.toggle('asked', i === joined);
      grid.hidden = !isHere;
      wait.hidden = isHere;
      wait.replaceChildren(...waitText(i === joined));
      hands.innerHTML = seat === undefined ? '' : `${devicePicture(seat)}<span>${isLost ? 'Where is your controller?' : deviceName(seat)}</span>`;
      says.replaceChildren(...(!isHere ? [] : picked === undefined ? ['Pick your team', ...capsOf(half)] : [`${all.find(({ id }) => id === picked)?.club.name} is ready!`]));
      cards.forEach((card, place) => {
        card.classList.toggle('here', isHere && place === at && picked === undefined);
        card.classList.toggle('taken', isTaken(half, place));
        markPicked(card, picked !== undefined && all[place]?.id === picked);
      });
    });
    const isReady = halves.every(({ picked }) => picked !== undefined);
    line.classList.toggle('go', isReady);
    line.textContent = isReady ? "Let's go!" : joined < 2 ? typeof halves[0]?.seat === 'string' ? 'Now Player 2!' : `Player ${joined + 1}: press a button on your controller, or a key.` : 'Both pick a team!';
    // While they are being asked, Back in the corner is the only way out, and there is nothing to change yet.
    others.hidden = joined < 2 || isReady;
    const [pad] = cfg('controls.menuButtons.back');
    others.replaceChildren('Change controls', input.lastUsed() === 'gamepad' && pad !== undefined ? padCap(input, pad) : el('kbd', {}, 'Esc'));
    page.classList.toggle('seated', isSeated());
  }

  function step(half: Half, by: number) {
    let to = half.at + by;
    // Over somebody who is taken, on to the next one.
    while (to >= 0 && to < places && isTaken(half, to)) to += Math.sign(by);
    if (to < 0 || to >= places) return;
    half.at = to;
    sound('menu-move');
  }
  function pick(half: Half, place = half.at) {
    if (isTaken(half, place)) return;
    const one = all[place];
    if (!one) return leave(onNew);
    half.at = place;
    half.picked = one.id;
    sound('menu-pick');
    const other = otherOf(half);
    // Whoever was looking at the same face is moved along.
    if (other && other.picked === undefined && isTaken(other, other.at)) other.at = all.findIndex(({ id }) => id !== one.id);
    const [first, second] = halves.map(({ picked }) => picked);
    if (first === undefined || second === undefined) return;
    sound('perfect');
    timer = setTimeout(() => leave(() => onDone(first, second)), GO_MS);
  }
  /** Answers whether the page is gone. */
  function press(half: Half, what: MenuAction): boolean {
    if (timer !== undefined) return false;
    if (half.picked !== undefined) {
      if (what === 'back') half.picked = undefined;
    } else if (what === 'pick') {
      pick(half);
      if (!page.isConnected) return true;
    } else if (what === 'back') {
      if (!isSeated()) {
        goBack();
        return true;
      }
      askAgain();
    } else if (what === 'left' || what === 'right') step(half, what === 'left' ? -1 : 1);
    else if (what === 'up' || what === 'down') step(half, what === 'up' ? -COLUMNS : COLUMNS);
    show();
    return false;
  }

  function onKey(event: KeyboardEvent) {
    // Any key is an answer here, and none may press the button that has the focus.
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      return isSeated() && timer === undefined ? askAgain() : goBack();
    }
    const side = sideOf(event.code);
    const own = (half: Half): ControlAction | undefined => {
      const bindings = keysOf(half).keyboard.bindings();
      return namesIn(bindings).find((action) => bindings[action].includes(event.code));
    };
    // A key that somebody has changed can be on the other half.
    const half = halves.find((each) => typeof each.seat === 'string' && own(each)) ?? halves.find(({ seat }) => seat === 'keyboard' || seat === side);
    if (!half) return stranger();
    const usual = half.seat === 'left' ? undefined : ON_KEYS[event.key];
    const action = own(half) ?? (half.seat === 'keyboard' ? cornerAction(half, event.code) : undefined);
    // Their third button is for a second thought, because Escape is a way out for both.
    const what = half.picked !== undefined && action === 'special' ? 'back' : usual ?? (action && THEIR_KEYS[action]);
    if (what) press(half, what);
    // This press asked both of them again, so the seats must not hear it as the first answer.
    if (input.seats.joined()?.length === 0) event.stopPropagation();
  }
  /** Somebody who joined with W, A, S and D and turned out to have the whole keyboard goes on with those. */
  function cornerAction(half: Half, code: string): ControlAction | undefined {
    const bindings = input.keyboardOf(personOf(half), sideOf(code)).bindings();
    return namesIn(bindings).find((action) => bindings[action].includes(code));
  }

  let strangeAt: number | undefined;
  let knownAt = -Infinity;
  /** Something was pressed that is nobody's: they want to play on something else. */
  function stranger() {
    if (isSeated() && timer === undefined) strangeAt ??= performance.now();
  }

  halves.forEach((half) => half.cards.forEach((card, place) => card.addEventListener('click', () => {
    if (half.seat === undefined || half.picked !== undefined || timer !== undefined) return;
    pick(half, place);
    if (page.isConnected) show();
  })));
  // This page has no openMenu(), so it leaves out the second half of a double click itself: the first may have been Back on the page before.
  page.querySelector<HTMLElement>('[data-back]')?.addEventListener('click', ({ detail }) => { if (detail < 2) goBack(); });

  // Out of the menu, so that the keys are heard and none of them moves a ring.
  input.setInMenu(true);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  for (const button of page.querySelectorAll('button')) button.tabIndex = -1;
  document.addEventListener('keydown', onKey);
  if (!input.seats.again()) input.seats.ask();
  show();
  let looked = '';
  frame = requestAnimationFrame(function look() {
    frame = requestAnimationFrame(look);
    const presses = input.pressesBySeat();
    // Asked again for each of them, because a press of one can be that both have to say it again.
    const seatsNow = () => input.seats.joined() ?? input.seats.all;
    for (const [seat, pressed] of presses) {
      if (!pressed.length) continue;
      if (seatsNow().includes(seat)) knownAt = performance.now();
      else stranger();
    }
    // Some programs make a second controller out of a real one, which then presses at the same time as somebody.
    if (strangeAt !== undefined && performance.now() - strangeAt > TOGETHER) {
      const isTwin = Math.abs(knownAt - strangeAt) < TOGETHER;
      strangeAt = undefined;
      if (!isTwin && timer === undefined) askAgain();
    }
    for (const [i, half] of halves.entries()) {
      const seat = seatsNow()[i];
      if (seat !== undefined && half.seat === undefined) {
        // The press that joins is not one that picks.
        half.seat = seat;
        if (isTaken(half, half.at)) half.at = all.findIndex((_, place) => !isTaken(half, place));
        sound('perfect');
        show();
        continue;
      }
      if (seat !== undefined && seat !== half.seat) {
        // With the other one on a controller, the whole keyboard is theirs. Or a controller came back under another number.
        half.seat = seat;
        show();
      }
      if (typeof half.seat !== 'number') continue;
      for (const what of presses.get(half.seat) ?? []) if (press(half, what)) return;
    }
    // A controller that is pulled out or comes back.
    const there = halves.map(({ seat }) => seat === undefined || input.isThere(seat)).join();
    if (there !== looked) show();
    looked = there;
  });
}
