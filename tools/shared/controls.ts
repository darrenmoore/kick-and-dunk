import { el } from './dom.ts';

export interface Limit { readonly min: number; readonly max: number; readonly step: number }

/** Builds controls that read and write through functions. `refresh` brings them all up to date. */
export function createControls() {
  const refreshers: (() => void)[] = [];
  const onRefresh = (update: () => void) => void refreshers.push(update);

  /** A real radio or checkbox, stretched see-through over what it looks like. */
  function toggle(
    type: 'radio' | 'checkbox', name: string, look: HTMLElement, isOn: () => boolean, onPick: (on: boolean) => void,
  ) {
    const input = el('input', { type, name });
    input.addEventListener('change', () => onPick(input.checked));
    onRefresh(() => (input.checked = isOn()));
    return el('label', { className: 'toggle' }, input, look);
  }

  return {
    onRefresh,
    refresh: () => refreshers.forEach((update) => update()),
    toggle,

    name(maxLength: number, get: () => string, set: (name: string) => void) {
      const input = el('input', { type: 'text', maxLength, autocomplete: 'off', spellcheck: false, placeholder: 'Type a name' });
      input.addEventListener('input', () => set(input.value));
      // Writing the same text back would move the typing cursor to the end.
      onRefresh(() => {
        if (input.value !== get()) input.value = get();
      });
      return { input, field: el('label', { className: 'field name' }, 'Name', input) };
    },

    range(label: string, { min, max, step }: Limit, get: () => number, set: (value: number) => void) {
      const input = el('input', { type: 'range', min: `${min}`, max: `${max}`, step: `${step}`, ariaLabel: label });
      input.addEventListener('input', () => set(input.valueAsNumber));
      onRefresh(() => (input.valueAsNumber = get()));
      return input;
    },

    color(label: string, get: () => string, set: (color: string) => void) {
      const input = el('input', { type: 'color', ariaLabel: label });
      input.addEventListener('input', () => set(input.value));
      onRefresh(() => (input.value = get()));
      return input;
    },
  };
}

export const group = (title: string, className: string, ...children: Node[]) =>
  el('fieldset', { className }, el('legend', {}, title), ...children);

export const chip = (text: string) => el('span', { className: 'chip' }, text);
