import { el } from '../../../tools/shared/dom.ts';
import type { Input } from '../input/input.ts';
import { gameAudio } from '../sound.ts';
import { createLogo } from './logo.ts';
import { openMenu } from './navigate.ts';
import { pictureButton } from './pieces/button.ts';
import type { Icon } from './pieces/icons.ts';
import './title.css';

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

export type Way = 'Campaign' | 'Arcade' | 'Practice' | 'Teams' | 'Settings';

interface FrontPage {
  input: Input;
  /** The button that took her to where she comes back from. It has the ring then, and Campaign at the start. */
  from?: Way;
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
  onSettings(): void;
}

/** Shows the logo and the big buttons in `root` until one of them is chosen. */
export function openFrontPage(root: HTMLElement, { input, from = 'Campaign', note = '', nextPrize, playing, ...choices }: FrontPage) {
  // The page stays on the screen for a moment after she has chosen. A second press then would start another match on top of the first.
  let isChosen = false;
  const buttons = new Map<Way, HTMLButtonElement>();
  const button = (name: Way, picture: Icon, className: string, onPress: () => void) => {
    const made = pictureButton(name, picture, className, () => {
      if (isChosen) return;
      isChosen = true;
      close();
      onPress();
    });
    buttons.set(name, made);
    return made;
  };
  const campaign = button('Campaign', 'plane', 'yellow', choices.onCampaign);
  void nextPrize?.then((prize) => {
    if (prize) campaign.insertAdjacentHTML('beforeend', `<i class="next-prize" aria-hidden="true">${prize}</i>`);
  }, (error: unknown) => console.warn('What is next on the tour would not come:', error));
  root.replaceChildren(el('section', { className: 'title front' },
    createLogo(),
    campaign,
    button('Arcade', 'bolt', 'purple arcade', choices.onArcade),
    el('p', { className: 'message', textContent: note }),
    el('div', { className: 'more' },
      button('Practice', 'target', 'purple', choices.onPractice),
      button('Teams', 'shirt', 'purple', choices.onProfiles),
      button('Settings', 'gear', 'purple', choices.onSettings)),
    ...(playing ? [whoIsPlaying(playing)] : [])));

  const closeMenu = openMenu(root, { input });
  buttons.get(from)?.focus();
  // Browsers allow no sound before the first press, so the first time the page opens it lands quietly.
  const landing = navigator.userActivation.hasBeenActive
    ? setTimeout(() => gameAudio().play('dunk', { strength: 0.4 }), LANDS_AT) : undefined;
  function close() {
    clearTimeout(landing);
    closeMenu();
  }
}
