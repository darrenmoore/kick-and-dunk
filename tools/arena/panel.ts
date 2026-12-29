import type { Arena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { cameraForWholePitch } from '../../src/presentation/arena/camera.ts';
import { floors } from '../../src/presentation/arena/registry.ts';
import { chip, createControls, group } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import type { ArenaEntry } from './arenas.ts';
import { createPieceList } from './piece_list.ts';
import { colorRow, folded, sliderRow } from '../shared/rows.ts';

type Limits = ReturnType<typeof limits>;
type Slider = Exclude<keyof Limits, 'nameLength'>;
type Keys<T, V> = { [K in keyof T]: T[K] extends V ? K : never }[keyof T] & string;

const limits = () => cfg('arenas.limits');

export interface Panel {
  show(entry: ArenaEntry): void;
  focusName(): void;
}

/** Builds the controls once. Each one reads the arena it is shown and hands back a changed copy. */
export function createPanel(container: HTMLElement, onChange: (arena: Arena) => void): Panel {
  let entry: ArenaEntry;
  const controls = createControls();
  const { refresh, onRefresh, toggle } = controls;

  const change = (part: Partial<Arena>) => {
    onChange({ ...entry.draft, ...part });
    refresh();
  };

  function slider<S extends 'pitch' | 'walls' | 'goal' | 'hoop' | 'floor' | 'camera' | 'light'>(
    section: S, key: Keys<Arena[S], number>, label: string, limit: Slider, unit = '',
  ) {
    return sliderRow(controls, label, limits()[limit], () => Number(entry.draft[section][key]),
      (value) => change({ [section]: { ...entry.draft[section], [key]: value } }), unit);
  }
  function sun(key: 'x' | 'y' | 'z', label: string, limit: Slider) {
    return sliderRow(controls, label, limits()[limit], () => entry.draft.light.sunFrom[key], (value) => {
      const { light } = entry.draft;
      change({ light: { ...light, sunFrom: { ...light.sunFrom, [key]: value } } });
    });
  }
  function color<S extends 'colors' | 'light'>(section: S, key: Keys<Arena[S], string>, label: string) {
    return colorRow(controls, label, () => String(entry.draft[section][key]),
      (value) => change({ [section]: { ...entry.draft[section], [key]: value } }));
  }

  function floorStyles() {
    return group('Floor', 'segments', ...Object.entries(floors).map(([style, { label, colors }]) =>
      toggle('radio', 'floor', chip(label), () => entry.draft.floor.style === style,
        // Another floor's colours would mean something else on this one, so it starts with its own.
        () => change({ floor: { ...entry.draft.floor, style, colors: colors.map((usual) => usual.default) } }))));
  }

  function floorColors() {
    const rows = el('div', { className: 'rows' });
    let shown = '';
    let inner = createControls();
    onRefresh(() => {
      const { style } = entry.draft.floor;
      if (style !== shown) {
        shown = style;
        inner = createControls();
        const usual = floors[style]?.colors ?? [];
        rows.replaceChildren(...usual.map(({ label, default: first }, i) =>
          colorRow(inner, label, () => entry.draft.floor.colors[i] ?? first, (value) => change({
            floor: { ...entry.draft.floor, colors: usual.map((other, j) => (i === j ? value : entry.draft.floor.colors[j] ?? other.default)) },
          }))));
      }
      inner.refresh();
    });
    return rows;
  }

  const name = controls.name(limits().nameLength, () => entry.draft.name, (text) => change({ name: text }));
  const pieces = createPieceList(change);
  const fit = el('button', { type: 'button', className: 'fit' }, 'Fit the whole pitch in');
  fit.addEventListener('click', () => change({ camera: cameraForWholePitch(entry.draft) }));
  onRefresh(() => pieces.show(entry));

  container.append(
    name.field,
    folded('Pitch', true,
      slider('pitch', 'length', 'Long', 'length', 'm'),
      slider('pitch', 'width', 'Wide', 'width', 'm'),
      slider('pitch', 'corner', 'Round corners', 'corner', 'm')),
    folded('Goals and hoops', true,
      slider('goal', 'width', 'Goal width', 'goalWidth', 'm'),
      slider('goal', 'height', 'Goal height', 'goalHeight', 'm'),
      slider('goal', 'depth', 'Goal depth', 'goalDepth', 'm'),
      slider('hoop', 'height', 'Hoop height', 'hoopHeight', 'm'),
      slider('hoop', 'radius', 'Hoop size', 'hoopRadius', 'm'),
      slider('hoop', 'reach', 'Hoop sticks out', 'hoopReach', 'm'),
      slider('hoop', 'turn', 'Board turned', 'hoopTurn', '°')),
    folded('Camera', true,
      slider('camera', 'height', 'Height', 'cameraHeight', 'm'),
      slider('camera', 'distance', 'Distance', 'cameraDistance', 'm'),
      slider('camera', 'fieldOfView', 'Wide view', 'fieldOfView', '°'),
      fit),
    folded('Floor and colours', false,
      floorStyles(), floorColors(),
      color('colors', 'lines', 'Lines'),
      color('colors', 'left', 'Left end'),
      color('colors', 'right', 'Right end'),
      color('colors', 'sides', 'Corners and sides')),
    folded('Light', false,
      color('light', 'sun', 'Sunlight'), slider('light', 'sunStrength', 'How bright', 'lightStrength'),
      color('light', 'sky', 'Light from the sky'), color('light', 'ground', 'Light off the ground'),
      slider('light', 'skyStrength', 'How bright', 'lightStrength'),
      sun('x', 'Sun left or right', 'sunAcross'), sun('y', 'Sun height', 'sunHeight'), sun('z', 'Sun behind or in front', 'sunAcross')),
    folded('Bounce and grip', false,
      slider('floor', 'bounce', 'Floor bounce', 'bounce'),
      slider('walls', 'bounce', 'Wall bounce', 'bounce'),
      slider('walls', 'height', 'Wall height', 'wallHeight', 'm'),
      slider('floor', 'grip', 'Grip', 'grip')),
    folded('Scenery', true, pieces.scenery),
    folded('Things to play with', true, pieces.elements),
  );

  return {
    show(next) {
      entry = next;
      refresh();
    },
    focusName: () => name.input.select(),
  };
}
