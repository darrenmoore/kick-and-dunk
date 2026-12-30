import { el } from '../../../../tools/shared/dom.ts';
import { cfg } from '../../../content/config.ts';
import './pieces.css';

/** A name that can be typed after pressing it, because the keys that move the ring would write in it. `onTyped` hears a new one. */
export function createNameBox(first: string, onTyped: (name: string) => void) {
  let now = first;
  const element = el('input', {
    type: 'text', className: 'name-box', maxLength: cfg('characters.limits.nameLength'), readOnly: true, ariaLabel: 'Name', autocomplete: 'off', spellcheck: false, value: first,
  });
  function endTyping() {
    if (element.readOnly) return;
    element.readOnly = true;
    getSelection()?.removeAllRanges();
    const typed = element.value.trim();
    if (typed && typed !== now) {
      now = typed;
      onTyped(typed);
    }
    element.value = now;
  }
  element.addEventListener('click', () => {
    if (!element.readOnly) return endTyping();
    element.readOnly = false;
    element.select();
  });
  element.addEventListener('blur', endTyping);
  element.addEventListener('keydown', (event) => {
    if (element.readOnly) {
      if (event.key === 'Enter') element.click();
      return;
    }
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === 'Escape') endTyping();
  });
  return {
    element,
    endTyping,
    isTyping: () => !element.readOnly,
    show(name: string) {
      now = element.value = name;
    },
  };
}
