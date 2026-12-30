import { cfg } from '../content/config.ts';
import type { MatchEvent, MatchSetup, MatchState } from './types.ts';

/**
 * Quiet help for somebody who is losing, from 0 to 1 for each person, and a little more trouble for somebody who always wins. It changes
 * only at a kick-off and in small steps, so that nobody notices. How much it was after earlier matches comes with the setup.
 */
const within = (value: number, most = 1) => Math.max(0, Math.min(most, value));
/** How far along from `from` to `full`. */
const part = (value: number, { from, full }: { from: number; full: number }) => within((value - from) / (full - from));
/** Two decimals: easy to read, and never a tiny bit more or less than it was. */
const towards = (now: number, wanted: number, { up, down }: { up: number; down: number }) =>
  Math.round((wanted > now ? Math.min(wanted, now + up) : Math.max(wanted, now - down)) * 100) / 100;

/** At a kick-off. Says whose help changed: for the owner and saved games, never for the screen. */
export function changeHelp({ assist, players }: MatchSetup, state: MatchState): MatchEvent[] {
  if (!assist || assist.fixed) return [];
  const { most, step, behind, ahead } = cfg('difficulty.assist');
  const pointsAhead = (id: string) => {
    const team = players.find((player) => player.id === id)?.team ?? '';
    const others = Object.entries(state.score).filter(([other]) => other !== team).map(([, points]) => points);
    return (state.score[team] ?? 0) - Math.max(0, ...others);
  };
  const events: MatchEvent[] = [];
  const by = Object.keys(assist.help).map(pointsAhead);
  const before = state.sharper;
  // Everybody in it is on one team, so any of them will do.
  const [lead = 0] = by;
  // Somebody who came with help only loses some of that when it goes well.
  const more = Object.values(assist.help).every((help) => help === 0) ? ahead.sharper * part(lead, ahead) : 0;
  state.sharper = towards(before, within(assist.sharper * (1 - part(-lead, behind)) + more), { up: step.sharper, down: step.sharper });
  for (const [id, start] of Object.entries(assist.help)) {
    const lead = pointsAhead(id);
    const now = state.help[id] ?? 0;
    const wanted = within(start + behind.help * part(-lead, behind) - ahead.help * part(lead, ahead), most + behind.help);
    state.help[id] = towards(now, wanted, step);
    if (state.help[id] !== now || state.sharper !== before) events.push({ type: 'assist', player: id, help: state.help[id], sharper: state.sharper });
  }
  return events;
}

/** How much help a person really gets now, whomever they are playing: the owner can turn all of it down. */
export const helpOf = ({ help }: Pick<MatchState, 'help'>, person: string | undefined): number => (person === undefined ? 0 : help[person] ?? 0) * cfg('difficulty.assist.strength');

/** What that help is. Never speed, and never a ball that bends in the air. */
export function gives(help: number) {
  const { aim, corner, reach, energy, stripe } = cfg('difficulty.assist.gives');
  return {
    /** Times as far off as anybody's shots and long throws. */
    off: 1 - aim * help,
    /** Nearer to the post, as a share of half the goal. */
    corner: corner * help,
    /** Times as far as anybody can get hold of a loose ball. */
    reach: 1 + reach * help,
    /** Times as fast as the energy for running usually comes back. */
    energy: 1 + energy * help,
    /** Wider, as a share of the bar. */
    stripe: stripe * help,
  };
}
export type Gives = ReturnType<typeof gives>;
