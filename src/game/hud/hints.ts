import { cfg } from '../../content/config.ts';
import { move } from '../../content/lookup.ts';
import { gives, helpOf } from '../../simulation/assist.ts';
import { bestMoment, wildness } from '../../simulation/shot.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import { personOf } from '../../simulation/steering.ts';
import type { AnyButton, MatchState, PassKind } from '../../simulation/types.ts';

export interface Hint {
  does: string;
  /** Left out for what a button always does. A move is brighter while it can be done, and a super is gold. */
  tone?: 'move' | 'super';
}
/** By button. One that is missing has nothing useful to do. */
export type Hints = Partial<Record<AnyButton | 'switch', Hint>>;
type Seen = Pick<MatchState, 'balls' | 'players' | 'help'> & Partial<Pick<MatchState, 'plays' | 'next'>>;

/** Nothing for `keep`: the ball only gets a little touch, so there is no reason to press it. */
const PASSES: Readonly<Record<PassKind, string | undefined>> = { mate: 'Pass', wall: 'Wall pass', long: 'Kick it long', keep: undefined };
/** Without a move, as decided in press() in the simulation. With the ball, pass is one of the above. */
const ALWAYS = {
  feet: { shoot: 'Shoot (hold)', special: 'Flick up' },
  /** Once the bar is well on its way. */
  charging: { shoot: 'Let go in the green!' },
  /** And when it is past the green. */
  tooLong: { shoot: 'Too much! Let go!' },
  hands: { shoot: 'Throw', special: 'Put it down' },
  without: { shoot: 'Catch', special: 'Jump', pass: 'Tackle' },
  /** With nobody to tackle. */
  alone: { shoot: 'Catch', special: 'Jump', pass: 'Jump' },
} as const satisfies Readonly<Record<string, Partial<Record<AnyButton, string>>>>;
const RUN = 'Run faster (hold)';

const has = ({ balls }: Seen, mine: string) => balls.find(({ holder }) => holder === mine)?.held;

function situationOf(state: Seen, mine: string): keyof typeof ALWAYS {
  const { players, help, plays = {} } = state;
  const held = has(state, mine);
  const me = players.find(({ id }) => id === mine);
  if (held && held !== 'free' && me && me.charge > bestMoment().from / 2) {
    return wildness(me.charge, gives(helpOf({ help }, personOf({ plays }, mine))).stripe) > 0 ? 'tooLong' : 'charging';
  }
  if (held === 'feet' || held === 'hands') return held;
  return players.some(({ team }) => team !== me?.team) ? 'without' : 'alone';
}

function hintOf(id: string): Hint {
  const { hint, moment } = move(id);
  if (momentCalled(moment)?.super) return { does: hint, tone: 'super' };
  // Without an exclamation mark it is what the button does all the time.
  return hint.endsWith('!') ? { does: hint, tone: 'move' } : { does: hint };
}

/** What her buttons do now, `mine` being whomever she plays: the move that each would start, and otherwise what it always does. `pass` is from `match.passNow()`. */
export function hintsFor(state: Seen, mine: string, pass: PassKind | null): Hints {
  const situation = situationOf(state, mine);
  const hints: Hints = { run: { does: RUN } };
  const known: Partial<Record<AnyButton, string | undefined>> = ALWAYS[situation];
  for (const button of ['shoot', 'special', 'pass'] as const) {
    const does = known[button];
    if (does) hints[button] = { does };
  }
  // Nothing else to read while she aims, but that she need not shoot.
  if (situation === 'charging' || situation === 'tooLong') {
    const fakes = state.players.find(({ id }) => id === mine)?.can?.run;
    if (fakes) hints.run = hintOf(fakes);
    return hints;
  }
  if (state.next?.[personOf({ plays: state.plays ?? {} }, mine) ?? '']) hints.switch = { does: 'Change player' };
  const passes = pass && PASSES[pass];
  if (passes && has(state, mine)) hints.pass = { does: passes };
  for (const [button, id] of Object.entries(state.players.find((each) => each.id === mine)?.can ?? {})) hints[button as AnyButton] = hintOf(id);
  return hints;
}

const BUTTONS = ['shoot', 'special', 'pass', 'run', 'switch'] as const;
const areSame = (one: Hint | undefined, other: Hint | undefined) => one?.does === other?.does && one?.tone === other?.tone;

/**
 * The hints as she reads them. As they are, they would flicker while she runs past people and walls. So a new one has to be true for a
 * little while first, hardly any for a move, because a header lasts half a second. What is gone stays a bit longer, which is no harm:
 * no press loses her the ball. When she gets or loses the ball everything changes at once, and while she does a move nothing does.
 */
export function createSteadyHints() {
  /** Seconds that something else has been true. */
  const waited: Partial<Record<(typeof BUTTONS)[number], number>> = {};
  let shown: Hints = {};
  let last: string | undefined;
  return (state: Seen, mine: string, pass: PassKind | null, seconds: number): Hints => {
    const now = hintsFor(state, mine, pass);
    const doing = state.players.find(({ id }) => id === mine)?.move;
    if (last !== undefined && doing && doing.through < 1) return shown;
    const situation = situationOf(state, mine);
    const { moveSeconds, otherSeconds, staysSeconds } = cfg('hud.hints');
    for (const button of BUTTONS) {
      const [was, next] = [shown[button], now[button]];
      waited[button] = situation !== last || areSame(was, next) ? 0 : (waited[button] ?? 0) + seconds;
      const enough = next?.tone && !was?.tone ? moveSeconds : was ? staysSeconds : otherSeconds;
      if (waited[button] && waited[button] < enough) now[button] = was;
      else waited[button] = 0;
    }
    last = situation;
    return (shown = now);
  };
}
