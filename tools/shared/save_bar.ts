import { byId, el } from './dom.ts';
import { ChangedElsewhere, type Entry, type FileKind, isUnsaved, saveEntry } from './files.ts';

export interface Situation {
  /** Why it cannot be saved yet, in plain words. */
  problem?: string;
  /** What the undo button says. It is hidden while there is nothing to undo. */
  undo?: string;
  /** What to say straight after saving. */
  done: string;
}

/**
 * The Save and Undo buttons and the line above them. Call `show` after anything changes. The page needs
 * elements with the ids save, undo and status.
 */
export function createSaveBar<T extends { id: string; name: string }, E extends Entry<T> = Entry<T>>(
  { kind, what, situation, onUndo, onDone }: {
    kind: FileKind<T>;
    /** "player", for "Your player is still here". */
    what: string;
    situation(entry: E): Situation;
    onUndo(entry: E): void;
    /** After a save, whether or not it worked. The draft may be another one, so show it again. */
    onDone(entry: E, worked: boolean): void;
  },
) {
  const saveButton = byId('save', HTMLButtonElement);
  const undoButton = byId('undo', HTMLButtonElement);
  const status = byId('status', HTMLElement);
  let shown: E | undefined;
  let saving = false;
  let lastSaved: T | undefined;
  let failed: T | undefined;

  function show(entry: E) {
    shown = entry;
    const { problem, undo, done } = situation(entry);
    const unsaved = isUnsaved(entry);
    const justSaved = !unsaved && entry.saved === lastSaved;
    // Not `disabled`: that would throw keyboard focus away the moment a save finishes.
    saveButton.ariaDisabled = String(saving || !unsaved || !!problem);
    saveButton.classList.toggle('done', !unsaved);
    saveButton.classList.toggle('just-saved', justSaved);
    saveButton.textContent = saving ? 'Saving…' : unsaved ? 'Save' : 'Saved!';
    undoButton.hidden = !unsaved || saving || !undo;
    undoButton.textContent = undo ?? '';
    const didNotSave = failed === entry.draft;
    status.classList.toggle('problem', didNotSave);
    status.textContent = didNotSave
      ? `That did not save. Your ${what} is still here, so try again in a moment.`
      : problem ?? (unsaved ? 'Not saved yet!' : justSaved ? done : 'All safe and sound.');
  }

  async function save(entry: E, replace = false) {
    let worked = false;
    saving = true;
    failed = undefined;
    show(entry);
    try {
      await saveEntry(kind, entry, replace);
      lastSaved = entry.saved;
      worked = true;
    } catch (error) {
      console.warn(error);
      if (error instanceof ChangedElsewhere) askWhich(entry, error);
      else failed = entry.draft;
    }
    saving = false;
    onDone(entry, worked);
  }

  function askWhich(entry: E, { inFile }: ChangedElsewhere<T>) {
    const keepMine = {
      'Keep mine': () => {
        stopTelling();
        void save(entry, true);
      },
    };
    const name = entry.draft.name.trim() || `This ${what}`;
    if (!inFile) {
      tell(`${name} was changed somewhere else, and that one will not open. Save yours over it?`, { ...keepMine, 'Not now': stopTelling });
      return;
    }
    tell(`${name} was changed somewhere else since you opened it. Which one do you want to keep?`, {
      ...keepMine,
      'Use the other one': () => {
        stopTelling();
        entry.saved = entry.draft = inFile;
        onDone(entry, true);
      },
    });
  }

  saveButton.addEventListener('click', () => {
    if (shown && saveButton.ariaDisabled !== 'true') void save(shown);
  });
  undoButton.addEventListener('click', () => shown && onUndo(shown));

  return { show, save: (entry: E) => void save(entry) };
}

/** A message over the picture, with a button for each action. */
export function tell(message: string, actions: Readonly<Record<string, () => void>>): void {
  const buttons = Object.entries(actions).map(([label, onAction]) => {
    const button = el('button', { type: 'button' }, label);
    button.addEventListener('click', onAction);
    return button;
  });
  byId('notice', HTMLElement).replaceChildren(el('p', {}, message), ...buttons);
  byId('notice', HTMLElement).hidden = false;
}
export const stopTelling = () => void (byId('notice', HTMLElement).hidden = true);
