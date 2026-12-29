import { cfg } from '../../content/config.ts';
import { createRandom } from '../../core/random.ts';
import { isStyle, type Style } from '../../simulation/ai/numbers.ts';
import type { Assist, MatchSetup, MatchState } from '../../simulation/types.ts';
import type { Kept } from './kept.ts';

/** Quiet help between one match and the next. What it does during a match is in src/simulation/assist.ts. */

const two = (value: number) => Math.round(value * 100) / 100;

/** What a match starts with. None at all when people play against each other, or it would be help against somebody. */
export function helpAtStart({ help, sharper }: Kept, people: readonly string[], players: MatchSetup['players']): Assist | undefined {
  const teams = new Set(players.filter(({ id }) => people.includes(id)).map(({ team }) => team));
  if (teams.size !== 1) return undefined;
  return { help: Object.fromEntries(people.map((id) => [id, help])), sharper };
}

/**
 * Up after a lost match, and slowly down after a won one. For winning with ease again and again, the others get sharper instead. It is one
 * scale: whoever still gets help has no sharper others, and the others are as they were again before help begins.
 */
export function afterMatch(kept: Kept, team: string, { score, clock }: Pick<MatchState, 'score' | 'clock'>): Kept {
  const { most, after } = cfg('difficulty.assist');
  const ahead = (score[team] ?? 0) - Math.max(0, ...Object.entries(score).filter(([other]) => other !== team).map(([, points]) => points));
  const isOver = clock?.phase === 'over';
  // Stopping when it goes badly is as good as losing. Any other time it says nothing.
  const lost = isOver ? clock.winner !== null && clock.winner !== team : ahead <= -after.gaveUpBehindBy;
  if (lost && kept.sharper > 0) return { ...kept, sharper: two(Math.max(0, kept.sharper - after.dullerLost)), easyWins: 0 };
  if (lost) return { help: two(Math.min(most, kept.help + after.lost)), sharper: 0, easyWins: 0 };
  if (!isOver) return kept;
  if (clock.winner !== team) return { ...kept, easyWins: 0 };
  const help = two(Math.max(0, kept.help - after.won));
  if (help > 0) return { help, sharper: 0, easyWins: 0 };
  if (ahead < after.easilyBy) return { help, sharper: two(Math.max(0, kept.sharper - after.duller)), easyWins: 0 };
  const easyWins = kept.easyWins + 1;
  return { help, sharper: easyWins < after.easyWins ? kept.sharper : two(Math.min(1, kept.sharper + after.sharper)), easyWins };
}

/** How the other team plays in a quick match: by luck, but never twice the same in a row. */
export function quickStyle(luck: number, last: unknown): Style | undefined {
  const all = cfg('difficulty.quick').filter(isStyle);
  const others = all.filter((style) => style !== last);
  const from = others.length ? others : all;
  return from[Math.floor(createRandom(luck)() * from.length)];
}
