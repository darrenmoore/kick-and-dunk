import type { Character, Role } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { team, teamIds } from '../../src/content/lookup.ts';
import { extraParts } from '../../src/presentation/characters/extras.ts';
import { hairStyles } from '../../src/presentation/characters/hair.ts';
import { chip, createControls, group } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';

export interface Panel {
  show(character: Character): void;
  focusName(): void;
}

const ROLES: Record<Role, string> = { player: 'Player', keeper: 'Keeper', coach: 'Coach' };

const SLIDERS: { key: keyof Character['body']; label: string; low: string; high: string }[] = [
  { key: 'height', label: 'Height', low: 'Small', high: 'Tall' },
  { key: 'build', label: 'Build', low: 'Slim', high: 'Strong' },
  { key: 'headSize', label: 'Head', low: 'Little', high: 'Big' },
];

/** Builds the controls once. Each one reads the character it is shown and hands back a changed copy. */
export function createPanel(container: HTMLElement, onChange: (character: Character) => void): Panel {
  let character: Character;
  const { refresh, onRefresh, toggle, ...controls } = createControls();
  const limits = cfg('characters.limits');

  const change = (part: Partial<Character>) => {
    character = { ...character, ...part };
    onChange(character);
    refresh();
  };

  function numberField() {
    const { min, max, step } = limits.number;
    const input = el('input', {
      type: 'number', min: `${min}`, max: `${max}`, step: `${step}`, ariaLabel: 'Shirt number',
    });
    const write = () => (input.value = String(character.number));
    input.addEventListener('input', () => {
      const typed = input.valueAsNumber;
      if (Number.isInteger(typed) && typed >= min && typed <= max) change({ number: typed });
    });
    // Half-typed numbers are left alone until she moves on, then the last good one comes back.
    input.addEventListener('blur', write);
    onRefresh(() => {
      if (document.activeElement !== input) write();
    });
    const stepper = (text: string, label: string, by: number) => {
      const button = el('button', { type: 'button', ariaLabel: label }, text);
      button.addEventListener('click', () =>
        change({ number: Math.min(max, Math.max(min, character.number + by)) }),
      );
      return button;
    };
    return el('div', { className: 'field number' },
      el('span', {}, 'Number'),
      el('div', { className: 'stepper' },
        stepper('−', 'One less', -step), input, stepper('+', 'One more', step)),
    );
  }

  function teams() {
    return group('Team', 'chips', ...teamIds().map((id) => {
      const look = chip(team(id).label);
      look.style.setProperty('--on', team(id).player.shirt);
      look.style.setProperty('--on-text', team(id).player.number);
      return toggle('radio', 'team', look, () => character.team === id, () => change({ team: id }));
    }));
  }

  function role(id: Role) {
    return toggle('radio', 'role', chip(ROLES[id]), () => character.role === id, () => change({ role: id }));
  }

  function styles() {
    return group('Hair', 'chips hair', ...Object.entries(hairStyles).map(([style, { label }]) =>
      toggle('radio', 'hair-style', chip(label), () => character.hair.style === style,
        () => change({ hair: { ...character.hair, style } })),
    ));
  }

  function colours(
    title: string, swatches: readonly string[], get: () => string, set: (color: string) => void, more: readonly HTMLElement[] = [], isMore = () => false,
  ) {
    const isNow = (color: string) => !isMore() && get().toLowerCase() === color.toLowerCase();
    const buttons = swatches.map((color, index) => {
      const look = el('span', { className: 'swatch' });
      look.style.background = color;
      const item = toggle('radio', title, look, () => isNow(color), () => set(color));
      item.querySelector('input')?.setAttribute('aria-label', `${title} ${index + 1}`);
      return item;
    });
    const custom = controls.color(`Pick any ${title.toLowerCase()}`, get, set);
    const wrap = el('label', { className: 'toggle custom', title: 'Any colour you like' },
      custom, el('span', { className: 'swatch' }, '+'));
    onRefresh(() => wrap.classList.toggle('on', !isMore() && !swatches.some(isNow)));
    return group(title, 'swatches', ...buttons, ...more, wrap);
  }

  /** Hair that goes through several colours. */
  function mixes() {
    return cfg('characters.swatches.hairMixes').map(({ name, color, more }) => {
      const look = el('span', { className: 'swatch', title: name });
      look.style.background = `linear-gradient(90deg, ${[color, ...more].join()})`;
      const item = toggle('radio', 'Hair colour', look, () => character.hair.more?.join() === more.join(),
        () => change({ hair: { style: character.hair.style, color, more: [...more] } }));
      item.querySelector('input')?.setAttribute('aria-label', name);
      return item;
    });
  }

  function extras() {
    return group('Extras', 'chips', ...Object.entries(extraParts).map(([id, { label }]) =>
      toggle('checkbox', id, chip(label), () => character.extras.includes(id), (on) => {
        const others = character.extras.filter((extra) => extra !== id);
        change({ extras: on ? [...others, id] : others });
      }),
    ));
  }

  function slider({ key, label, low, high }: (typeof SLIDERS)[number]) {
    const input = controls.range(label, limits[key], () => character.body[key],
      (value) => change({ body: { ...character.body, [key]: value } }));
    return el('div', { className: 'slider' },
      el('b', {}, label), el('small', {}, low), input, el('small', {}, high));
  }

  const name = controls.name(limits.nameLength, () => character.name, (text) => change({ name: text }));
  const swatches = cfg('characters.swatches');
  container.append(
    el('div', { className: 'pair' }, name.field, numberField()),
    teams(),
    group('Plays as', 'segments', role('player'), role('keeper'), role('coach')),
    styles(),
    colours('Hair colour', swatches.hair, () => character.hair.color,
      (color) => change({ hair: { style: character.hair.style, color } }), mixes(), () => Boolean(character.hair.more?.length)),
    colours('Skin', swatches.skin, () => character.skin, (skin) => change({ skin })),
    extras(),
    el('div', { className: 'sliders' }, ...SLIDERS.map(slider)),
  );

  return {
    show(next) {
      character = next;
      refresh();
    },
    focusName: () => name.input.select(),
  };
}
