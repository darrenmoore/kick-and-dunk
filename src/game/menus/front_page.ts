import { el } from '../../../tools/shared/dom.ts';
import { ICONS as TOUR_ICONS } from '../campaign/icons.ts';
import type { Input } from '../input/input.ts';
import { gameAudio, volumes } from '../sound.ts';
import { createLogo } from './logo.ts';
import { openMenu } from './navigate.ts';
import './title.css';

/** All 24 by 24. */
const ICONS = {
  campaign: TOUR_ICONS.plane,
  arcade: TOUR_ICONS.bolt,
  player: TOUR_ICONS.shirt,
  practice: '<path fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 3.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />',
  how: '<path d="M1 4.5C5 2.5 8.5 3 11 5V21C8.5 19 5 18.5 1 20.5ZM23 4.5C19 2.5 15.5 3 13 5V21C15.5 19 19 18.5 23 20.5Z" />',
  settings: '<path fill-rule="evenodd" d="M10 1h4l.6 3 2 .9L19.2 3 22 5.8 20.1 8.4 21 10.4 24 11v3l-3 .6-.9 2 1.9 2.6L19.2 22 16.6 20.1 14.6 21 14 24H10l-.6-3-2-.9L4.8 22 2 19.2 3.9 16.6 3 14.6 0 14V11l3-.6.9-2L2 5.8 4.8 3 7.4 4.9 9.4 4ZM12 8.2a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6Z" />',
  controls: '<path fill-rule="evenodd" d="M7 5H17C22 5 24 12 23.5 17 23.2 20.5 19.5 20.5 18 18L16.5 15.5H7.5L6 18C4.5 20.500.8 20.500.5 17 0 12 2 5 7 5ZM6 8V9.5H4.5V11.5H6V13H8V11.5H9.5V9.5H8V8ZM15.5 10.5a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 0 0-2.6 0ZM18.3 8.3a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 0 0-2.4 0Z" />',
};

const NOTE = '<path d="M9 3.5 21 1V16.500A3.500 3 0 1 1 18.500 13.700V6L11.500 7.500V19A3.500 3 0 1 1 9 16.200Z" />';
const CROSSED_OUT = '<path class="crossed" d="M3 2 22 22" />';

/** Only the music, here and in a match. The kicks and the crowd stay. */
function musicButton() {
  const button = el('button', { type: 'button', className: 'small music' });
  const isOff = () => volumes.get().muted || volumes.get().musicOff;
  const show = () => {
    button.ariaLabel = button.title = isOff() ? 'Music on' : 'Music off';
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${NOTE}${isOff() ? CROSSED_OUT : ''}</svg>`;
  };
  button.addEventListener('click', () => {
    volumes.set(isOff() ? { muted: false, musicOff: false } : { musicOff: true });
    show();
  });
  show();
  return button;
}

/** Whoever is playing, in the corner. Only to be seen: they are changed in Teams. The name is there at once, and the face has its place already. */
function whoIsPlaying({ name, color, face }: NonNullable<FrontPage['playing']>) {
  const place = el('i', { ariaHidden: 'true' });
  place.style.setProperty('--person', color);
  void face.then((src) => {
    if (src !== undefined) place.append(el('img', { src, alt: '' }));
  }, (error: unknown) => console.warn('The face of who is playing would not come:', error));
  return el('p', { className: 'playing', title: 'Playing now' }, place, el('b', {}, name));
}

/** When the logo hits, in milliseconds after it is added. The same moment is in title.css. */
const LANDS_AT = 420;

interface FrontPage {
  input: Input;
  /** Something to tell her, such as that the game did not start. */
  note?: string;
  /** The flag of the country that comes next on the tour, or the cup she won, as SVG, once it is known. */
  nextPrize?: Promise<string | undefined>;
  /** Whoever is playing: the name of their team, and later the face of its star. Nobody until there is a profile. */
  playing?: { name: string; color: string; face: Promise<string | undefined> };
  onCampaign(): void;
  onArcade(): void;
  onPractice(): void;
  onProfiles(): void;
  onHowToPlay(): void;
  onSettings(): void;
  onControls(): void;
}

/** Shows the logo and the big buttons in `root` until one of them is chosen. */
export function openFrontPage(root: HTMLElement, { input, note = '', nextPrize, playing, ...choices }: FrontPage) {
  // The page stays on the screen for a moment after she has chosen. A second press then would start another match on top of the first.
  let isChosen = false;
  const button = (name: string, icon: keyof typeof ICONS, onPress: () => void, className = '', words?: string) => {
    const made = el('button', { type: 'button', className });
    made.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`;
    made.append(words ? el('span', { className: 'says' }, name, el('small', {}, words)) : name);
    made.addEventListener('click', () => {
      if (isChosen) return;
      isChosen = true;
      close();
      onPress();
    });
    return made;
  };
  const campaign = button('Campaign', 'campaign', choices.onCampaign, 'start', 'Travel the world');
  void nextPrize?.then((prize) => {
    if (prize) campaign.insertAdjacentHTML('beforeend', `<i class="next-prize" aria-hidden="true">${prize}</i>`);
  }, (error: unknown) => console.warn('What is next on the tour would not come:', error));
  const controls = button('', 'controls', choices.onControls, 'small keys');
  controls.ariaLabel = controls.title = 'Controls';
  root.replaceChildren(el('section', { className: 'title front' },
    createLogo(),
    campaign,
    button('Arcade', 'arcade', choices.onArcade, 'start arcade'),
    el('p', { className: 'message', textContent: note }),
    el('div', { className: 'more' },
      button('Practice', 'practice', choices.onPractice),
      button('Teams', 'player', choices.onProfiles),
      button('How to Play', 'how', choices.onHowToPlay),
      button('Settings', 'settings', choices.onSettings)),
    // After Campaign, which has to be the first thing to choose.
    controls,
    musicButton(),
    ...(playing ? [whoIsPlaying(playing)] : [])));

  const closeMenu = openMenu(root, { input });
  // Browsers allow no sound before the first press, so the first time the page opens it lands quietly.
  const landing = navigator.userActivation.hasBeenActive
    ? setTimeout(() => gameAudio().play('dunk', { strength: 0.4 }), LANDS_AT) : undefined;
  function close() {
    clearTimeout(landing);
    closeMenu();
  }
}
