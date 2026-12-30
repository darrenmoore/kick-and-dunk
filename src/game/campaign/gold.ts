import type { Country } from '../../content/country.ts';
import { move, moveIds } from '../../content/lookup.ts';
import { creditedTo } from '../../simulation/steering.ts';
import type { MatchEvent, MatchState } from '../../simulation/types.ts';
import type { Progress } from './progress.ts';

/** Who did it, seen from her. Whatever she does while she plays a teammate is hers. */
type By = 'her' | 'friend' | 'other';

/** One small thing to do in a match. Each listens to everything that happens in it, as the sounds do. */
export interface GoldRule {
  /** Whether somebody with these moves can do it. Until then she hears nothing of it. */
  possible(knows: readonly string[]): boolean;
  begin(): { onEvent(event: MatchEvent, by: By | undefined): void; done(): boolean };
}

/** By what a move does and not by its name, so that Slam Dunk and Mega Dunk are both a dunk. */
const does = (id: string | undefined, what: string): boolean => id !== undefined && moveIds().includes(id) && move(id).does === what;
const needs = (what: string): GoldRule['possible'] => (knows) => knows.some((id) => does(id, what));

/** Enough of something. `what` names what she did, or nothing if it does not count. With `isDifferent` the same one counts once. */
const enough = (many: number, what: (event: MatchEvent) => string | undefined, isDifferent = false): GoldRule['begin'] => () => {
  const did: string[] = [];
  return {
    onEvent(event, by) {
      const one = by === 'her' ? what(event) : undefined;
      if (one !== undefined && !(isDifferent && did.includes(one))) did.push(one);
    },
    done: () => did.length >= many,
  };
};
const cameOff = (what: string) => (event: MatchEvent) => (event.type === 'trick' && does(event.move, what) ? event.move : undefined);

/** Somebody has the ball now, or has hit it. */
const TOUCHES: ReadonlySet<MatchEvent['type']> = new Set(['kick', 'pass', 'throw', 'control', 'catch', 'flick', 'save', 'knock']);

/** By the id that a country file uses. */
export const GOLD_RULES: Readonly<Record<string, GoldRule>> = {
  /** Passed against the wall, and scored before the others had the ball. */
  'wall-pass-goal': {
    possible: () => true,
    begin() {
      let passed: number | undefined;
      let isOffWall = false;
      let isDone = false;
      const forget = () => {
        passed = undefined;
        isOffWall = false;
      };
      return {
        onEvent(event, by) {
          // From her hands a pass is a throw too, but one at the hoop always belongs to a move.
          if (by === 'her' && (event.type === 'pass' || event.type === 'throw') && event.move === undefined) passed = event.ball;
          else if (event.type === 'wall' && event.ball === passed) isOffWall = true;
          else if (event.type === 'goal' || event.type === 'hoop') {
            isDone ||= isOffWall && by === 'her';
            forget();
          } else if (event.type === 'ball-in') forget();
          else if (TOUCHES.has(event.type) || (event.type === 'tackle' && event.from !== null)) {
            if (by === 'other') forget();
            passed = undefined;
          } else if (event.type === 'post' || event.type === 'rim' || event.type === 'board') passed = undefined;
        },
        done: () => isDone,
      };
    },
  },
  'three-dodges': { possible: needs('round'), begin: enough(3, cameOff('round')) },
  /** They have to go in. A keeper can knock one out of her hands. */
  'two-dunks': { possible: needs('dunk'), begin: enough(2, (event) => (event.type === 'hoop' && does(event.move, 'dunk') ? event.move : undefined)) },
  'two-flicks-over': { possible: needs('over'), begin: enough(2, cameOff('over')) },
  'five-moves': { possible: (knows) => knows.length >= 5, begin: enough(5, (event) => (event.type === 'move' && event.stage === 'act' ? event.move : undefined), true) },
};

/** The words of a gold stamp that she can go for now: she has the other one, and the moves for it. */
export const goldToTry = ({ id, gold }: Country, progress: Pick<Progress, 'stamps' | 'gold'>, knows: readonly string[]): string | undefined =>
  (gold && progress.stamps.includes(id) && !progress.gold.includes(id) && Object.hasOwn(GOLD_RULES, gold.rule) && GOLD_RULES[gold.rule]?.possible(knows) ? gold.words : undefined);

/** Listens to one match from its first step, and answers whether she has done what `rule` asks for. */
export function watchForGold(rule: string | undefined, { mine, players }: { mine: string; players: readonly { id: string; team: string }[] }) {
  const watching = rule !== undefined && Object.hasOwn(GOLD_RULES, rule) ? GOLD_RULES[rule]?.begin() : undefined;
  const teamOf = new Map(players.map(({ id, team }) => [id, team]));
  /** Whom she was playing during the step that is told now. That changes at the end of one. */
  let plays: MatchState['plays'] = {};
  /** Who touched each ball last. She may play somebody else by the time it goes in. */
  const touched = new Map<number, { player: string; by: By }>();
  const whose = (player: string): By => (teamOf.get(player) !== teamOf.get(mine) ? 'other' : creditedTo({ plays }, player) === mine ? 'her' : 'friend');

  function by(event: MatchEvent): By | undefined {
    if (!('player' in event) || event.player === null) return undefined;
    if (event.type !== 'goal' && event.type !== 'hoop') return whose(event.player);
    if (event.team !== teamOf.get(event.player)) return 'other';
    const from = touched.get(event.ball);
    return from?.player === event.player ? from.by : whose(event.player);
  }

  return {
    step(events: readonly MatchEvent[], state: Pick<MatchState, 'plays'>): void {
      for (const event of events) {
        const who = by(event);
        if (who && TOUCHES.has(event.type) && 'ball' in event && 'player' in event && event.player !== null) touched.set(event.ball, { player: event.player, by: who });
        watching?.onEvent(event, who);
      }
      plays = { ...state.plays };
    },
    done: (): boolean => watching?.done() ?? false,
  };
}
