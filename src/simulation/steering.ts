import type { MatchState, Switching } from './types.ts';

/** Whether somebody may take over a teammate: with a button, or also by passing to them. */
export type ChangeHow = Switching['how'][string];
export const isChangeHow = (value: unknown): value is ChangeHow => value === 'button' || value === 'itself';

type Plays = Pick<MatchState, 'plays'>;

/** Whom a person is playing now: their own player, or a teammate they have changed to. */
export const steeredBy = ({ plays }: Plays, person: string): string => plays[person] ?? person;

/** The person who plays this player now. Without one it is the player itself, and nobody for the own player of somebody who plays another one. */
export function personOf({ plays }: Plays, player: string): string | undefined {
  const person = Object.keys(plays).find((id) => plays[id] === player);
  return person ?? (player in plays ? undefined : player);
}

/**
 * Under whose name something counts that a player did: that of the person who played it. The own player of somebody who plays another one goes by the
 * name of that one meanwhile, or the computer's goals would count as hers.
 */
export function creditedTo(state: Plays, player: string): string {
  let name = personOf(state, player);
  if (name !== undefined) return name;
  name = player;
  // Two people on one team may each have taken over from the other.
  for (let next = state.plays[name]; next !== undefined; next = state.plays[name]) name = next;
  return name;
}

/** What each person asks for, given to whoever they are playing now. */
export const handedOver = <Asked>(state: Plays, presses: Readonly<Record<string, Asked>>): Record<string, Asked> =>
  Object.fromEntries(Object.entries(presses).map(([person, press]) => [steeredBy(state, person), press]));
