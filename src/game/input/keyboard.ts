interface KeyboardOptions {
  isBound: (code: string) => boolean;
  /** In a menu the keys still do what they do on any page: Tab, Enter, scrolling. */
  inMenu: () => boolean;
  onChange: (what: 'pressed' | 'released') => void;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches('input, select, textarea'));

/** The bound keys that are down now, by `event.code`: the place on the keyboard, whatever is printed on it. */
export function listenToKeyboard({ isBound, inMenu, onChange }: KeyboardOptions): ReadonlySet<string> {
  const down = new Set<string>();
  window.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || event.ctrlKey || event.altKey || event.metaKey || !isBound(event.code)) return;
    if (!inMenu()) event.preventDefault();
    if (event.repeat) return;
    down.add(event.code);
    onChange('pressed');
  });
  window.addEventListener('keyup', (event) => {
    if (down.delete(event.code)) onChange('released');
  });
  // The key may come up while another window has the keyboard, and then nobody says so.
  window.addEventListener('blur', () => {
    down.clear();
    onChange('released');
  });
  return down;
}
