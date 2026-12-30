import type { Character } from '../../src/content/character.ts';
import { team } from '../../src/content/lookup.ts';
import { kitOf } from '../../src/presentation/characters/look.ts';
import { createPortraits } from '../../src/presentation/characters/portrait.ts';
import { el } from '../shared/dom.ts';
import { isUnsaved } from '../shared/files.ts';
import type { PlayerEntry } from './players.ts';

// Long enough that dragging a slider does not redraw the picture at every step.
const PORTRAIT_DELAY_MS = 150;

interface Card {
  button: HTMLButtonElement;
  picture: HTMLImageElement;
  number: HTMLElement;
  name: HTMLElement;
  drawn?: Character;
}

/** The row of players. Call the returned function after anything changes. */
export function createCards(row: HTMLElement, onPick: (entry: PlayerEntry) => void) {
  const portraits = createPortraits();
  const cards = new Map<PlayerEntry, Card>();
  let timer = 0;
  let shown: PlayerEntry | undefined;

  function addCard(entry: PlayerEntry): Card {
    const picture = el('img', { alt: '' });
    const number = el('b');
    const name = el('span');
    const button = el('button', { type: 'button', className: 'card' }, picture, number, name);
    button.addEventListener('click', () => onPick(entry));
    const card: Card = { button, picture, number, name };
    cards.set(entry, card);
    row.append(button);
    return card;
  }

  function drawPortraits() {
    for (const [entry, card] of cards) {
      if (card.drawn === entry.draft) continue;
      card.picture.src = portraits.draw(entry.draft);
      card.drawn = entry.draft;
    }
  }

  return (entries: readonly PlayerEntry[], selected: PlayerEntry) => {
    for (const [entry, card] of cards) {
      if (entries.includes(entry)) continue;
      card.button.remove();
      cards.delete(entry);
    }
    for (const entry of entries) {
      const { button, number, name } = cards.get(entry) ?? addCard(entry);
      const { draft } = entry;
      const label = draft.name.trim() || 'New player';
      const unsaved = isUnsaved(entry);
      number.textContent = String(draft.number);
      name.textContent = label;
      button.style.setProperty('--team', kitOf(draft).shirt);
      button.style.setProperty('--on-team', kitOf(draft).number);
      button.classList.toggle('unsaved', unsaved);
      button.ariaCurrent = String(entry === selected);
      button.ariaLabel = `${label}, number ${draft.number}, ${team(draft.team).label}${unsaved ? ', not saved yet' : ''}`;
    }
    if (shown !== selected) {
      shown = selected;
      cards.get(selected)?.button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    clearTimeout(timer);
    timer = window.setTimeout(drawPortraits, PORTRAIT_DELAY_MS);
  };
}
