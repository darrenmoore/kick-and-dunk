import { el } from '../../../tools/shared/dom.ts';
import { glowOf, team } from '../../content/lookup.ts';
import type { Character } from '../../content/character.ts';
import { badge } from '../../presentation/library/badge.ts';
import './campaign.css';

/** What somebody says, in a big balloon with their name on it. */
export function createBubble({ name, team: of }: Pick<Character, 'name' | 'team'>, words: string): HTMLElement {
  const tag = el('strong', {});
  tag.innerHTML = `<svg viewBox="-56 -60 112 120" aria-hidden="true"><g class="badge">${badge(team(of).badge)}</g></svg>`;
  tag.append(name);
  // A line breaks between two sentences first, or she reads "You made" and then "it! Bring".
  const sentences = words.split(/(?<=[!?.]) /).flatMap((sentence, i) => [i ? ' ' : '', el('span', {}, sentence)]);
  const bubble = el('div', { className: 'bubble' }, tag, el('p', {}, ...sentences));
  bubble.style.setProperty('--team', glowOf(of) ?? team(of).player.shirt);
  return bubble;
}
