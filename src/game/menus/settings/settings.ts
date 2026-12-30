import { el } from '../../../../tools/shared/dom.ts';
import type { Input } from '../../input/input.ts';
import { openMenu } from '../navigate.ts';
import { doorCard } from '../pieces/card.ts';
import { answerOnce, questionPage } from '../pieces/page.ts';
import { openControls } from './controls.ts';
import { openPicture } from './picture.ts';
import { openPlaying } from './playing.ts';
import { openSound } from './sound.ts';
import './settings.css';

/** A page of Settings, in `menu`. `onBack` is called when it has closed itself. */
export interface SettingsPage { input: Input; onBack(): void }

/** Two by two. Everything on their pages is remembered at once, so there is no Save. */
const PAGES = [
  { name: 'Sound', icon: 'sound', words: 'Music, crowd and kicks', open: openSound },
  { name: 'Picture', icon: 'eye', words: 'Camera and fireworks', open: openPicture },
  { name: 'Playing', icon: 'playing', words: 'Help in a match', open: openPlaying },
  { name: 'Controls', icon: 'controller', words: 'Which button does what', open: openControls },
] as const;

/** Opens in the title and over a match that stands still. `from` is the page she comes back from. */
export function openSettings(menu: HTMLElement, { input, onClose }: { input: Input; onClose: () => void }, from?: string): void {
  const answer = answerOnce(() => closeMenu());
  const cards = PAGES.map((page) => doorCard(page, () => answer(() =>
    page.open(menu, { input, onBack: () => openSettings(menu, { input, onClose }, page.name) }))));
  const { element } = questionPage(menu, input, 'Settings', el('div', { className: 'middle doors' }, ...cards));
  const closeMenu = openMenu(element, {
    input,
    back: () => answer(() => {
      menu.replaceChildren();
      onClose();
    }),
  });
  cards[PAGES.findIndex(({ name }) => name === from)]?.focus();
}
