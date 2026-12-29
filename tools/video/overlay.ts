// The words and the wipes of a film, on nothing at all, so that they can be laid over it. `overlay.begin()` starts the clock.
import { createWipe } from '../../src/game/menus/wipe.ts';

/** Seconds from the start of the film. `*stars*` round a word make it yellow. */
interface Caption { at: number; seconds: number; text: string; middle?: boolean }
interface Script { captions: Caption[]; wipes: number[] }
declare global { interface Window { overlay: { ready: boolean; isEmpty(): boolean; begin(script: Script): void } } }

/** The game's own wipe takes this long to cover everything, and `wipes` says when it has. */
const COVER_SECONDS = 0.42;
const root = document.querySelector('#captions');

function show({ seconds, text, middle }: Caption) {
  const caption = document.createElement('p');
  caption.className = middle ? 'caption middle' : 'caption';
  caption.append(...text.split(' ').map((word) => {
    const part = document.createElement('span');
    part.textContent = word.replaceAll('*', '');
    if (word.includes('*')) part.className = 'hot';
    return part;
  }));
  root?.append(caption);
  caption.animate([{ transform: 'translateX(-1500px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.1, .9, .3, 1)', fill: 'both' });
  [...caption.children].forEach((word, i) => word.animate(
    [{ transform: 'translateY(60px) scale(.4)', opacity: 0 }, { transform: 'translateY(-10px) scale(1.12)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }],
    { duration: 320, delay: 120 + i * 90, easing: 'ease-out', fill: 'both' },
  ));
  setTimeout(() => {
    caption.animate([{ transform: 'none' }, { transform: 'translateX(-2200px)' }], { duration: 240, easing: 'cubic-bezier(.7, 0, .9, .4)', fill: 'both' });
    setTimeout(() => caption.remove(), 260);
  }, (seconds - 0.24) * 1000);
}

window.overlay = {
  ready: false,
  isEmpty: () => !document.querySelector('.caption, .wipe'),
  begin({ captions, wipes }) {
    for (const each of captions) setTimeout(() => show(each), each.at * 1000);
    for (const at of wipes) {
      setTimeout(() => {
        const wipe = createWipe();
        void wipe.cover().then(() => wipe.uncover());
      }, (at - COVER_SECONDS) * 1000);
    }
  },
};
void document.fonts.load("italic 900 100px 'Exo 2'").then(() => { window.overlay.ready = true; });
