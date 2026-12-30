import { cfg } from '../content/config.ts';
import type { MatchEvent } from '../simulation/types.ts';

/** What the voice of the stadium says about something, as the id of a sound. Most things it says nothing about. */
function lineFor(event: MatchEvent, isOurs: (team: string) => boolean): string | undefined {
  switch (event.type) {
    case 'goal':
    case 'hoop': {
      if (!isOurs(event.team)) return undefined;
      const { goal, moves } = cfg('audio.stadium');
      const byMove: Readonly<Record<string, string>> = moves;
      if (event.move !== undefined && Object.hasOwn(byMove, event.move)) return byMove[event.move];
      return event.type === 'goal' ? goal : undefined;
    }
    case 'hype-full':
      return isOurs(event.team) ? 'say-super-ready' : undefined;
    case 'whistle':
      return event.why === 'half-time' ? 'say-half-time' : event.why === 'golden-goal' ? 'say-golden-goal' : undefined;
    case 'over':
      return event.winner !== null && isOurs(event.winner) ? 'say-win' : undefined;
    default:
      return undefined;
  }
}

/**
 * The voice of the stadium. It says one thing at a time: straight after one line the next is left out, unless that is about a score or
 * the match itself.
 */
export function createStadium(play: (id: string) => void, isOurs: (team: string) => boolean) {
  let quietUntil = -Infinity;
  function say(id: string, tick: number) {
    quietUntil = tick + cfg('audio.stadium.quietSeconds') * cfg('game.simulation.stepsPerSecond');
    play(id);
  }
  return {
    say,
    onEvent(event: MatchEvent, tick: number): void {
      const line = lineFor(event, isOurs);
      if (line === undefined || (event.type === 'hype-full' && tick < quietUntil)) return;
      say(line, tick);
    },
  };
}
