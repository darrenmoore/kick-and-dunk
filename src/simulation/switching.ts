import { cfg } from '../content/config.ts';
import { secondsTo } from './ai/team.ts';
import type { Ball } from './ball.ts';
import type { Runner } from './player.ts';
import { steeredBy } from './steering.ts';
import type { Command, MatchEvent, MatchSetup, MatchState } from './types.ts';

/** Lets people take over a teammate that the computer plays. Nothing in here happens in a match where nobody wants that. */
export function createSwitching({ setup, runners, balls, state, emit }: {
  setup: MatchSetup;
  runners: readonly Runner[];
  balls: readonly Ball[];
  state: MatchState;
  emit(event: MatchEvent): void;
}) {
  const { people = [], how = {} } = setup.switching ?? {};
  const held = new Set<string>();
  /** Who was marked for each person a step ago. */
  let was: MatchState['next'] = {};
  const runnerOf = (id: string) => runners.find((runner) => runner.state.id === id);

  /** Teammates that the computer plays now. Never the keeper: nobody would be in the goal. */
  function free(person: string): Runner[] {
    const taken = people.map((each) => steeredBy(state, each));
    const team = runnerOf(person)?.state.team;
    return runners.filter(({ state: { id, team: of, role } }) => of === team && role === 'player' && !taken.includes(id));
  }

  /** How soon somebody can do something about the ball. Whoever is on the wrong side of it has to run round first. */
  function worth({ state: { position, team } }: Runner): number {
    const [near] = balls.map((ball) => ({ ball, seconds: secondsTo(ball.state, position) })).sort((one, two) => one.seconds - two.seconds);
    if (!near) return Infinity;
    const { ball, seconds } = near;
    const holder = ball.state.holder === null ? undefined : runnerOf(ball.state.holder);
    const upfield = setup.attacks[team]?.includes('left') ? -1 : 1;
    const isBeaten = holder !== undefined && holder.state.team !== team && (position.x - ball.state.position.x) * upfield > 0;
    return seconds + (isBeaten ? cfg('game.switching.beatenSeconds') : 0);
  }

  /** Stays with the same one until another is clearly better, or the mark over them would jump to and fro. */
  function best(person: string, marked: readonly string[]): string | undefined {
    if (runnerOf(steeredBy(state, person))?.state.ball !== null) return undefined;
    const all = free(person).filter(({ state: { id } }) => !marked.includes(id)).map((runner) => ({ id: runner.state.id, seconds: worth(runner) })).sort((one, two) => one.seconds - two.seconds);
    const [first] = all;
    const same = all.find(({ id }) => id === was[person]);
    return first && same && same.seconds < first.seconds + cfg('game.switching.staysSeconds') ? same.id : first?.id;
  }

  function change(person: string, to: string): void {
    const from = steeredBy(state, person);
    const [left, taken] = [runnerOf(from), runnerOf(to)];
    if (!left || !taken) return;
    if (to === person) delete state.plays[person];
    else state.plays[person] = to;
    delete state.meeting[from];
    // What she holds down is no new press for the one she becomes, and a shot that the computer was winding up is not hers.
    taken.down = { ...left.down };
    taken.ran = left.ran;
    taken.early = left.early = null;
    taken.charging = false;
    taken.state.charge = 0;
    emit({ type: 'switch', person, from, player: to });
  }

  function look(): void {
    was = state.next;
    state.next = {};
    if (state.clock && state.clock.phase !== 'play') return;
    for (const person of people) {
      // Not the one that is marked for somebody else, or one of two presses at the same moment would do nothing.
      const to = how[person] && best(person, Object.values(state.next));
      if (to) state.next[person] = to;
    }
  }

  return {
    /** For a pass by somebody who goes along with it. */
    goesAlong: (player: string): boolean => people.some((person) => how[person] === 'itself' && steeredBy(state, person) === player),
    /** After everything else in a step, so that each of them is played by the same one for the whole of it. */
    endStep(commands: Readonly<Record<string, Command>>): void {
      if (!people.length) return;
      const were = new Map(people.map((person) => [person, steeredBy(state, person)]));
      const isPlaying = !state.clock || state.clock.phase === 'play';
      for (const person of people) {
        const mine = were.get(person) ?? person;
        const presses = commands[mine]?.switch === true;
        const isNew = presses && !held.has(person);
        if (presses) held.add(person);
        else held.delete(person);
        if (!isPlaying || !how[person]) continue;
        const passed = how[person] === 'itself' ? balls.find(({ meantFor, state: ball }) => meantFor?.by === mine && ball.lastTouch === mine && ball.held === 'free') : undefined;
        const to = passed?.meantFor?.player ?? (isNew ? state.next[person] : undefined);
        // Somebody else may have taken that one in this very step.
        if (to && free(person).some(({ state: { id } }) => id === to)) change(person, to);
      }
      look();
    },
    /** Everybody is their own player again. */
    reset(): void {
      for (const person of Object.keys(state.plays)) change(person, person);
      state.next = {};
    },
  };
}
