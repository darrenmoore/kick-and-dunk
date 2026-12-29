import type { createControls, Limit } from './controls.ts';
import { el } from './dom.ts';

type Controls = ReturnType<typeof createControls>;

export function sliderRow(
  { range, onRefresh }: Controls, label: string, limit: Limit, get: () => number, set: (value: number) => void, unit = '',
) {
  const value = el('output');
  const places = `${limit.step}`.split('.')[1]?.length ?? 0;
  onRefresh(() => (value.textContent = `${get().toFixed(places)}${unit && ` ${unit}`}`));
  return el('label', { className: 'row' }, el('span', {}, label), range(label, limit, get, set), value);
}

export function colorRow({ color }: Controls, label: string, get: () => string, set: (value: string) => void) {
  return el('label', { className: 'row' }, el('span', {}, label), color(label, get, set));
}

export function folded(title: string, open: boolean, ...children: Node[]) {
  return el('details', { open }, el('summary', {}, title), el('div', { className: 'rows' }, ...children));
}
