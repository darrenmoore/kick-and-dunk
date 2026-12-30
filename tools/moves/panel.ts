import { cfg } from '../../src/content/config.ts';
import type { Move, MoveNumbers } from '../../src/content/moves.ts';
import { isLevel, type Level, levelIds } from '../../src/simulation/ai/numbers.ts';
import { namesIn } from '../../src/core/input.ts';
import { chip, createControls, group } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import { sliderRow } from '../shared/rows.ts';
import { DEFENDERS, type Defender } from '../../src/game/training/attempt.ts';
import { isSuper, type MoveEntry } from './moves.ts';

/** Who else is on the pitch. Not part of a move, and not saved. */
export interface Others { defender: Defender; keeper: Level | undefined }

const LONGEST_NAME = 24;
const POINTS = { min: 0, max: 400, step: 10 };
const UNITS: Readonly<Partial<Record<keyof MoveNumbers, string>>> = { windUp: 's', recovery: 's', reach: 'm' };

/** The controls for one move. They are made once, and each reads the move that is on show and hands back a changed copy. */
export function createPanel(container: HTMLElement, { onChange, onOthers, others, twoPeople }: {
  /** `what` is the number that was changed, or nothing for its name or points. */
  onChange(move: Move, what?: keyof MoveNumbers): void;
  onOthers(others: Others): void;
  others(): Others;
  /** Who has which keys, with a friend. */
  twoPeople(): string;
}) {
  let entry: MoveEntry;
  const controls = createControls();
  const { refresh, onRefresh, toggle } = controls;
  const change = (part: Partial<Move>, what?: keyof MoveNumbers) => {
    onChange({ ...entry.draft, ...part }, what);
    refresh();
  };

  const name = controls.name(LONGEST_NAME, () => entry.draft.name, (text) => change({ name: text }));

  const rows = namesIn(cfg('tricks.sliders')).map((key) => {
    const { label, ...limit } = cfg('tricks.sliders')[key];
    // In a file 0 means that the move has no use for this number, and then it gets no slider. So no slider goes down to 0, or it would be gone.
    const row = sliderRow(controls, label, { ...limit, min: Math.max(limit.min, limit.step) }, () => entry.draft.numbers[key],
      (value) => change({ numbers: { ...entry.draft.numbers, [key]: value } }, key), UNITS[key]);
    onRefresh(() => (row.hidden = entry.saved.numbers[key] === 0));
    return row;
  });
  const points = sliderRow(controls, 'Fills the bar', POINTS, () => entry.draft.points, (value) => change({ points: value }));
  onRefresh(() => (points.hidden = isSuper(entry.draft)));

  const pick = (part: Partial<Others>) => {
    onOthers({ ...others(), ...part });
    refresh();
  };
  const keepers: { label: string; id: Level | undefined }[] = [
    ...levelIds().filter(isLevel).map((id) => ({ label: id.charAt(0).toUpperCase() + id.slice(1), id })), { label: 'No keeper', id: undefined },
  ];

  const whose = el('p', { className: 'whose' });
  onRefresh(() => {
    whose.hidden = others().defender !== 'friend';
    if (!whose.hidden) whose.textContent = twoPeople();
  });

  container.append(
    name.field,
    el('div', { className: 'rows' }, ...rows, points),
    group('Somebody in the way', 'chips', ...namesIn(DEFENDERS).map((id) =>
      toggle('radio', 'defender', chip(DEFENDERS[id]), () => others().defender === id, () => pick({ defender: id }))), whose),
    group('How good is the keeper?', 'chips', ...keepers.map(({ label, id }) =>
      toggle('radio', 'keeper', chip(label), () => others().keeper === id, () => pick({ keeper: id })))),
  );

  return {
    refresh,
    show(next: MoveEntry) {
      entry = next;
      refresh();
    },
  };
}
