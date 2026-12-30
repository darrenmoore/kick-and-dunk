import { cfg } from '../../src/content/config.ts';
import type { Sound } from '../../src/content/sound.ts';
import { chip, createControls } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import { type Entry, isUnsaved } from '../shared/files.ts';

type Place = Entry<Sound>;

/** The tracks a place plays: another one each time it starts. */
export const playlist = ({ takes, take }: Sound) => takes[take]!.files;

function withTrack(sound: Sound, file: string, on: boolean): Sound {
  // In the order of the list, so ticking something off and on again is no change.
  const files = cfg('audio.tracks').map((track) => track.file)
    .filter((each) => (each === file ? on : playlist(sound).includes(each)));
  return { ...sound, takes: sound.takes.map((take, i) => (i === sound.take ? { ...take, files } : take)) };
}

/** Every track there is, used or not, with a tick for each place that plays it. */
export function createMusicList(root: HTMLElement, { playing, selected, hear, hearJoin, pick, edit }: {
  /** The track that can be heard now. */
  playing(): string | undefined;
  selected(): Place | undefined;
  hear(file: string): void;
  hearJoin(file: string): void;
  pick(place: Place): void;
  edit(place: Place, sound: Sound): void;
}) {
  let refresh = () => {};
  return {
    refresh: () => refresh(),
    draw(places: readonly Place[]) {
      const controls = createControls();
      const headings = places.map((place) => {
        const button = el('button', { type: 'button' }, place.draft.name);
        button.addEventListener('click', () => pick(place));
        controls.onRefresh(() => {
          button.ariaLabel = isUnsaved(place) ? `${place.draft.name}, not saved yet` : place.draft.name;
          button.ariaCurrent = String(place === selected());
          button.classList.toggle('unsaved', isUnsaved(place));
        });
        return button;
      });

      const rows = cfg('audio.tracks').map(({ file, name }) => {
        const symbol = el('i', { ariaHidden: 'true' });
        const play = el('button', { type: 'button', className: 'track', ariaLabel: name }, symbol, name);
        play.addEventListener('click', () => hear(file));
        const join = el('button', { type: 'button', className: 'join', ariaLabel: `Hear the join of ${name}` }, 'Hear the join');
        join.addEventListener('click', () => hearJoin(file));
        const ticks = places.map((place) => {
          const tick = controls.toggle('checkbox', '', chip(''), () => playlist(place.draft).includes(file),
            (on) => edit(place, withTrack(place.draft, file, on)));
          tick.querySelector('input')!.ariaLabel = `${name} in ${place.draft.name}`;
          return tick;
        });
        const row = el('li', {}, el('div', {}, play, join), ...ticks);
        controls.onRefresh(() => {
          const on = playing() === file;
          row.classList.toggle('playing', on);
          play.ariaPressed = String(on);
          symbol.textContent = on ? '■' : '▶';
          join.hidden = !on;
        });
        return row;
      });

      root.style.setProperty('--places', String(places.length));
      root.replaceChildren(
        el('div', { className: 'places' },
          el('p', {}, 'Press a track to hear it. Tick where it plays. With more than one tick, it changes every time.'), ...headings),
        el('ul', {}, ...rows));
      refresh = controls.refresh;
      refresh();
    },
  };
}
