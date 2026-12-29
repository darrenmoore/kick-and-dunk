import { type Arena, AT_THE_MIDDLE, type Item } from '../../src/content/arena.ts';
import type { Setting } from '../../src/presentation/arena/piece.ts';
import { pieces, settingsFor } from '../../src/presentation/arena/registry.ts';
import { chip, createControls } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import type { ArenaEntry } from './arenas.ts';
import { colorRow, sliderRow } from '../shared/rows.ts';

type ItemKind = 'scenery' | 'elements';
type Value = Item['settings'][string];

/** One line in the list: a piece in the arena's file and where it is in there, or one that could be added. */
interface Line { piece: string; label: string; on: boolean; index?: number }

/**
 * Every piece there is, ticked if it shows in the arena. The settings come from each piece's own
 * definition, so a new piece needs nothing here.
 */
export function createPieceList(change: (part: Partial<Arena>) => void) {
  const scenery = createList('scenery', change);
  const elements = createList('elements', change);
  return {
    scenery: scenery.box,
    elements: elements.box,
    show(entry: ArenaEntry) {
      scenery.show(entry);
      elements.show(entry);
    },
  };
}

function createList(kind: ItemKind, change: (part: Partial<Arena>) => void) {
  const box = el('div', { className: 'pieces' });
  let entry: ArenaEntry;
  let shown: ArenaEntry | undefined;
  let layout = '';
  let controls = createControls();

  const items = () => entry.draft[kind];
  const labelOf = (piece: string) => pieces[kind][piece]?.label ?? `${piece} (not in the game)`;

  function lines(): Line[] {
    const here = items().map(({ piece, hidden }, index): Line => ({ piece, label: labelOf(piece), on: !hidden, index }));
    const known = new Set(here.map(({ piece }) => piece));
    const others = Object.keys(pieces[kind]).filter((piece) => !known.has(piece))
      .map((piece): Line => ({ piece, label: labelOf(piece), on: false }));
    return [...here, ...others].sort((a, b) => a.label.localeCompare(b.label));
  }

  function flip({ piece, index }: Line) {
    if (index === undefined) {
      const places = [{ ...AT_THE_MIDDLE, ...pieces[kind][piece]?.startsAt }];
      change({ [kind]: [...items(), { piece, settings: {}, places }] });
      return;
    }
    change({
      [kind]: items().map((item, i): Item => {
        if (i !== index) return item;
        const { hidden, ...shown } = item;
        return hidden ? shown : { ...item, hidden: true };
      }),
    });
  }

  function settingRows(piece: string, index: number) {
    const settings = pieces[kind][piece]?.settings ?? {};
    const get = (key: string) => settingsFor(settings, items()[index]?.settings ?? {})[key];
    const set = (key: string, value: Value) => change({
      [kind]: items().map((item, i) => (i === index ? { ...item, settings: { ...item.settings, [key]: value } } : item)),
    });
    return Object.entries(settings).map(([key, setting]) => control(setting, () => get(key) ?? setting.default, (value) => set(key, value)));
  }

  function control(setting: Setting, get: () => Value, set: (value: Value) => void): HTMLElement {
    switch (setting.kind) {
      case 'number': return sliderRow(controls, setting.label, setting, () => Number(get()), set);
      case 'color': return colorRow(controls, setting.label, () => String(get()), set);
      case 'switch': return controls.toggle('checkbox', setting.label, chip(setting.label), () => get() === true, set);
      case 'choice': {
        const select = el('select', { ariaLabel: setting.label },
          ...Object.entries(setting.options).map(([value, label]) => el('option', { value }, label)));
        select.addEventListener('change', () => set(select.value));
        controls.onRefresh(() => (select.value = String(get())));
        return el('label', { className: 'row' }, el('span', {}, setting.label), select);
      }
    }
  }

  function draw() {
    controls = createControls();
    const open = new Set([...box.querySelectorAll('details[open]')].map((one) => one.getAttribute('data-line')));
    const all = lines();
    box.replaceChildren(...all.map((it, i) => {
      const { piece, label, on, index } = it;
      const same = all.filter((line) => line.piece === piece);
      const nth = all.slice(0, i).filter((line) => line.piece === piece).length + 1;
      const title = same.length > 1 ? `${label} ${nth}` : label;
      const tick = el('input', { type: 'checkbox', checked: on, ariaLabel: title });
      tick.addEventListener('change', () => flip(it));
      const rows = on && index !== undefined ? settingRows(piece, index) : [];
      if (!rows.length) return el('div', { className: 'piece' }, tick, el('span', {}, title));
      const line = `${piece} ${nth}`;
      const details = el('details', { open: open.has(line) && entry === shown }, el('summary', {}, title), el('div', { className: 'rows' }, ...rows));
      details.setAttribute('data-line', line);
      return el('div', { className: 'piece' }, tick, details);
    }));
  }

  return {
    box,
    show(next: ArenaEntry) {
      entry = next;
      const now = JSON.stringify(lines());
      if (entry !== shown || now !== layout) draw();
      shown = entry;
      layout = now;
      controls.refresh();
    },
  };
}
