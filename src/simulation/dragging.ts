import { cfg } from '../content/config.ts';
import type { MatchEvent, MatchSetup, MatchState } from './types.ts';

/**
 * How much a match is dragging, from 0 to 1: it climbs while nobody tries anything, and falls with everything that somebody does. The same for
 * both teams, and part of the match, because others go by it. The number that the crowd and the lights follow is another one, only for show.
 */
export function createDragging({ arena, attacks }: Pick<MatchSetup, 'arena' | 'attacks'>) {
  let dragging = 0;
  let period = '';

  /** Somebody who is not a keeper sends it off near where they score. */
  function isTry({ players }: Pick<MatchState, 'players'>, id: string, at: { x: number; z: number }): boolean {
    const by = players.find((each) => each.id === id);
    return by?.role === 'player' && (attacks[by.team] ?? []).some((side) =>
      Math.hypot(at.x - ((side === 'left' ? -1 : 1) * arena.pitch.length) / 2, at.z) < cfg('game.dragging.tryWithin'));
  }

  function fallsBy(state: Pick<MatchState, 'players'>, event: MatchEvent): number {
    const { shot, save, nearMiss, trick, tackle } = cfg('game.dragging.falls');
    switch (event.type) {
      case 'goal':
      case 'hoop':
        return 1;
      case 'kick':
      case 'throw':
        return isTry(state, event.player, event.at) ? shot : 0;
      case 'save':
        return save;
      case 'near-miss':
        return nearMiss;
      case 'trick':
        return trick;
      case 'tackle':
        return event.from ? tackle : 0;
      default:
        return 0;
    }
  }

  /** After every step. Without a clock, as in practice, nothing drags. */
  return (state: Pick<MatchState, 'players' | 'clock'>, events: readonly MatchEvent[], dt: number): number => {
    const { clock } = state;
    if (!clock) return 0;
    const now = `${clock.half} ${clock.golden}`;
    if (now !== period || clock.phase === 'over') dragging = 0;
    period = now;
    if (clock.phase === 'play') dragging = Math.min(1, dragging + dt / cfg('game.dragging.seconds'));
    for (const event of events) dragging = Math.max(0, dragging - fallsBy(state, event));
    return dragging;
  };
}
