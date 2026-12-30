import { creditedTo, personOf } from '../../simulation/steering.ts';
import type { Command, Side, Vec3 } from '../../simulation/types.ts';
import { buttonsIn, commandsIn } from './commands.ts';
import { createPlayback, type Playback } from './playback.ts';
import type { SavedEvent, SavedGame } from './saved_game.ts';
import { CHARGES, chargeOf, clockTime, placeOf, POWERFUL, wayOf } from './words.ts';

/** Where a keeper stood, seen from the goal behind them. */
export interface KeeperStood { player: string; action: string; fromMiddle: number; fromLine: number }

/** A kick or throw at a goal or hoop, or running in with the ball. */
export interface Shot {
  step: number;
  player: string;
  /** Who was playing them, if it was not their own player. Null for the computer, when their own person was somebody else. */
  person?: string | null;
  how: 'shot' | 'throw' | 'pass' | 'run';
  at: Vec3;
  /** In words, as on the screen: "bottom right". */
  place: string;
  side: Side;
  /** Metres to the goal line, and from the middle of the pitch towards the camera. */
  fromLine: number;
  fromMiddle: number;
  /**
   * The way the stick was held, as on the screen, or null if it was not. Only known for people. Letting go of it together with
   * the button, a moment too soon, still counts as holding it.
   */
  stick?: string | null;
  facing: string;
  /** Every button that was down. Only known for people. */
  buttons?: string[];
  /** From 0 to 1. Only kicks are charged. */
  charge?: number;
  keeper?: KeeperStood;
}

export type Entry = { step: number } & (
  | { kind: 'score'; into: 'goal' | 'hoop'; team: string; player: string | null; person?: string | null; points: number; long: boolean; ownGoal: boolean; score: Record<string, number>; shot?: Shot }
  | { kind: 'save'; player: string; person?: string | null; shot?: Shot }
  | { kind: 'near-miss'; side: Side; shot?: Shot }
  | { kind: 'lost'; player: string; person?: string | null; how: LostHow; to: string; at: Vec3; place: string }
  | { kind: 'switch'; person: string; player: string }
  | { kind: 'whistle'; why: string }
  | { kind: 'over'; winner: string | null });

export type LostHow = 'tackled' | 'taken by the keeper' | 'a pass went to them' | 'they got the shot' | 'it got away';

export interface Tally { taken: number; scored: number }

/** What somebody did, and with it what a person did while they played a teammate. */
export interface Totals {
  player: string;
  team: string;
  isPerson: boolean;
  goals: number;
  hoops: number;
  points: number;
  saves: number;
  /** By place in words: how many shots, and how many of them went in. */
  shots: Record<string, Tally>;
  /** The kicks among them, by how long shoot was held. */
  charges: Partial<Record<typeof CHARGES[number], Tally>>;
  passes: number;
  /** Pressed pass with nobody there. */
  nobodyThere: number;
  lost: Partial<Record<LostHow, number>>;
  /** New presses of each button, whatever buttons there are. Only for people. */
  pressed?: Record<string, number>;
  /** Ways of scoring that were used more than once, the most used first, and how many of those were powerful shots. */
  habits: { way: string; times: number; powerful: number }[];
}

export interface Story {
  playback: Playback;
  entries: Entry[];
  totals: Totals[];
  /** What the person who played this player in a step asked for. */
  commandAt(player: string, step: number): Command | undefined;
}

type Of<T extends SavedEvent['type']> = Extract<SavedEvent, { type: T }>;
/** Steps. */
const LET_GO = 6;
const SENT = ['kick', 'throw', 'pass'];

/** What happened in a saved game, from what was written down. */
export function storyOf(game: SavedGame): Story {
  const { parts, start: { recipe: { setup, people } } } = game;
  const playback = createPlayback(game);
  const { events } = playback;
  const from = parts[0]?.from ?? 1;
  const commands = new Map(people.map((id) => [id, parts.flatMap((part) => commandsIn(part.commands[id] ?? {}))]));
  /** Whom the people were playing while this step was played. They change at the end of one. */
  const during = (step: number) => ({ plays: playback.playsAt(step - 1) });
  const nameFor = (player: string, step: number) => creditedTo(during(step), player);
  const commandAt = (player: string, step: number) => commands.get(personOf(during(step), player) ?? '')?.[step - from];
  function played(player: string, step: number): { person?: string | null } {
    const person = personOf(during(step), player);
    if (person === undefined) return { person: null };
    return person === player ? {} : { person };
  }

  const known = new Map(setup.players.map((each) => [each.id, each]));
  const teamOf = (id: string | null) => (id === null ? undefined : known.get(id)?.team);
  const lineAt = setup.arena.pitch.length / 2;
  const endsOf = (team: string | undefined): readonly Side[] => (team === undefined ? [] : setup.attacks[team] ?? []);

  function keeperAt(side: Side, step: number): KeeperStood | undefined {
    const keeper = setup.players.find(({ role, team }) => role === 'keeper' && !endsOf(team).includes(side));
    const stood = keeper && playback.stateAt(step).players.find(({ id }) => id === keeper.id);
    return stood && { player: stood.id, action: stood.action, fromMiddle: stood.position.z, fromLine: lineAt - Math.abs(stood.position.x) };
  }

  /** The kick, throw or run that a ball was on. `side` is where it went, when that is known. */
  function shotFrom(event: Of<'kick' | 'throw' | 'pass' | 'control' | 'catch' | 'flick' | 'touch'>, side?: Side, end?: Of<'goal' | 'hoop'>): Shot {
    const sent = SENT.includes(event.type);
    const step = sent || !end ? event.step : end.step;
    const player = playback.stateAt(step - 1).players.find(({ id }) => id === event.player);
    const at = sent || !end ? event.at : player?.position ?? end.at;
    const ends = endsOf(teamOf(event.player));
    const nearest = at.x < 0 ? 'left' : 'right';
    const to = side ?? (ends.includes(nearest) ? nearest : ends[0] ?? nearest);
    const command = commandAt(event.player, step);
    const facing = player?.facing ?? 0;
    return {
      step, at, side: to,
      player: event.player,
      ...played(event.player, step),
      how: !sent ? 'run' : event.type === 'kick' ? 'shot' : event.type === 'throw' ? 'throw' : 'pass',
      place: placeOf(at, setup.arena.pitch),
      fromLine: Math.max(0, to === 'right' ? lineAt - at.x : lineAt + at.x),
      fromMiddle: at.z,
      facing: wayOf(Math.sin(facing), Math.cos(facing)) ?? '',
      ...(command ? { stick: stickBefore(event.player, step), buttons: buttonsIn(command) } : {}),
      ...('charge' in event && event.charge !== undefined ? { charge: event.charge } : {}),
      ...withKeeper(keeperAt(to, step)),
    };
  }
  function stickBefore(player: string, step: number): string | null {
    for (let back = 0; back < LET_GO; back++) {
      const move = commandAt(player, step - back)?.move;
      const way = move && wayOf(move.x, move.z);
      if (way) return way;
    }
    return null;
  }
  const withKeeper = (keeper: KeeperStood | undefined) => (keeper ? { keeper } : {});

  /** Not a pass by hand, and not a keeper getting it away from their own goal. */
  function isAtGoal(event: SavedEvent): boolean {
    if (event.type !== 'kick' && event.type !== 'throw') return false;
    const { role, team } = known.get(event.player) ?? {};
    const ends = endsOf(team);
    const ahead = ends.length > 1 || (ends[0] === 'left' ? event.at.x < 0 : event.at.x > 0);
    if (role === 'keeper' && !ahead) return false;
    if (event.type === 'kick') return true;
    const command = commandAt(event.player, event.step);
    return command ? !command.pass : ahead;
  }

  const entries: Entry[] = [];
  const losses: Extract<Entry, { kind: 'lost' }>[] = [];
  /** By ball: who had it last and how it left them. */
  const last = new Map<number, { player: string; by: 'has' | SavedEvent['type']; at: Vec3 }>();
  const moved = new Map<number, Of<'kick' | 'throw' | 'pass' | 'control' | 'catch' | 'flick' | 'touch'>>();
  const score: Record<string, number> = { ...playback.stateAt(playback.first).score };

  function lose(step: number, player: string, to: string, how: LostHow, at: Vec3): void {
    losses.push({ kind: 'lost', step, player, ...played(player, step), to, how, at, place: placeOf(at, setup.arena.pitch) });
  }

  for (const event of events) {
    const { step } = event;
    if (event.type === 'kick' || event.type === 'throw' || event.type === 'pass') {
      moved.set(event.ball, event);
      last.set(event.ball, { player: event.player, by: event.type, at: event.at });
    } else if (event.type === 'control' || event.type === 'catch' || event.type === 'flick' || event.type === 'touch') {
      const had = last.get(event.ball);
      if (had && teamOf(had.player) !== teamOf(event.player)) {
        const { by } = had;
        const isTheirKeeper = known.get(event.player)?.role === 'keeper';
        const shot = moved.get(event.ball);
        const how: LostHow = by === 'has' ? (isTheirKeeper ? 'taken by the keeper' : 'it got away')
          : shot && isAtGoal(shot) ? 'they got the shot' : 'a pass went to them';
        lose(step, had.player, event.player, how, had.by === 'has' ? event.at : had.at);
      }
      last.set(event.ball, { player: event.player, by: 'has', at: event.at });
      moved.set(event.ball, event);
    } else if (event.type === 'tackle' && event.from !== null) {
      const ball = [...last].find(([, { player }]) => player === event.from)?.[0] ?? 0;
      lose(step, event.from, event.player, 'tackled', event.at);
      last.delete(ball);
    } else if (event.type === 'ball-in') {
      moved.delete(event.ball);
      last.delete(event.ball);
      // Nothing is said about who has it at a kick-off.
      const taker = playback.stateAt(step + 6).balls[event.ball]?.holder;
      if (!taker) continue;
      last.set(event.ball, { player: taker, by: 'has', at: event.at });
      moved.set(event.ball, { step, type: 'control', player: taker, ball: event.ball, at: event.at });
    } else if (event.type === 'goal' || event.type === 'hoop') {
      score[event.team] = (score[event.team] ?? 0) + event.points;
      const shot = moved.get(event.ball);
      const isTheirs = shot?.player === event.player && SENT.includes(shot.type);
      entries.push({
        kind: 'score', step, into: event.type, team: event.team, player: event.player,
        // Whoever it was when they shot. They may have changed while it flew.
        ...(event.player === null ? {} : played(event.player, isTheirs ? shot.step : step)), points: event.points, long: event.long,
        ownGoal: event.player !== null && teamOf(event.player) !== event.team,
        score: { ...score },
        ...(shot ? { shot: shotFrom(shot, event.side, event) } : {}),
      });
      last.delete(event.ball);
    } else if (event.type === 'save' || event.type === 'near-miss') {
      const shot = moved.get(event.ball);
      const from = shot && SENT.includes(shot.type) ? { shot: shotFrom(shot) } : {};
      entries.push(event.type === 'save' ? { kind: 'save', step, player: event.player, ...played(event.player, step), ...from } : { kind: 'near-miss', step, side: event.side, ...from });
    } else if (event.type === 'switch') entries.push({ kind: 'switch', step, person: event.person, player: event.player });
    else if (event.type === 'whistle') entries.push({ kind: 'whistle', step, why: event.why });
    else if (event.type === 'over') entries.push({ kind: 'over', step, winner: event.winner });
  }
  // A shot that was saved says so already.
  const isSaved = ({ step, how }: { step: number; how: LostHow }) => how === 'they got the shot' && entries.some((entry) => entry.kind === 'save' && entry.step === step);
  entries.push(...losses.filter((loss) => people.includes(nameFor(loss.player, loss.step)) && !isSaved(loss)));
  entries.sort((one, two) => one.step - two.step);

  const scores = entries.flatMap((entry) => (entry.kind === 'score' ? [entry] : []));

  const scorerOf = ({ player, person, step, shot }: (typeof scores)[number]) =>
    person ?? (player === null ? undefined : nameFor(player, shot?.player === player ? shot.step : step));

  function pressesOf(player: string): Record<string, number> {
    const pressed: Record<string, number> = {};
    let before: string[] = [];
    for (const command of commands.get(player) ?? []) {
      const down = command ? buttonsIn(command) : [];
      for (const name of down) if (!before.includes(name)) pressed[name] = (pressed[name] ?? 0) + 1;
      before = down;
    }
    return pressed;
  }

  const totals = setup.players.map(({ id, team }): Totals => {
    const hers = scores.filter((entry) => scorerOf(entry) === id && !entry.ownGoal);
    const shots: Totals['shots'] = {};
    const charges = new Map(CHARGES.map((charge) => [charge, { taken: 0, scored: 0 }]));
    for (const event of events) {
      if ((event.type !== 'kick' && event.type !== 'throw') || nameFor(event.player, event.step) !== id || !isAtGoal(event)) continue;
      const wentIn = hers.some(({ shot }) => shot?.step === event.step);
      const place = (shots[placeOf(event.at, setup.arena.pitch)] ??= { taken: 0, scored: 0 });
      const charge = event.type === 'kick' && event.charge !== undefined ? charges.get(chargeOf(event.charge)) : undefined;
      for (const tally of charge ? [place, charge] : [place]) {
        tally.taken++;
        if (wentIn) tally.scored++;
      }
    }
    const lost: Totals['lost'] = {};
    for (const { player, how, step } of losses) if (nameFor(player, step) === id) lost[how] = (lost[how] ?? 0) + 1;
    const ways = new Map<string, Shot[]>();
    for (const { shot } of hers) if (shot) ways.set(habitOf(shot), [...ways.get(habitOf(shot)) ?? [], shot]);
    const count = (type: SavedEvent['type']) => events.filter((event) => event.type === type && 'player' in event && event.player !== null && nameFor(event.player, event.step) === id).length;
    return {
      player: id, team, shots, lost,
      charges: Object.fromEntries([...charges].filter(([, { taken }]) => taken)),
      isPerson: people.includes(id),
      goals: hers.filter(({ into }) => into === 'goal').length,
      hoops: hers.filter(({ into }) => into === 'hoop').length,
      points: hers.reduce((sum, { points }) => sum + points, 0),
      saves: count('save'),
      passes: count('pass'),
      nobodyThere: count('touch'),
      ...(people.includes(id) ? { pressed: pressesOf(id) } : {}),
      habits: [...ways].filter(([, used]) => used.length > 1).sort(([, one], [, two]) => two.length - one.length)
        .map(([way, used]) => ({ way, times: used.length, powerful: used.filter(({ charge = 0 }) => charge >= POWERFUL).length })),
    };
  });

  return { playback, entries, totals, commandAt };
}

const HOW = { shot: 'shot', throw: 'threw', pass: 'passed', run: 'ran it in' } as const;

/** "shot upwards from the bottom right" */
function habitOf({ how, stick, facing, place }: Shot): string {
  const way = stick ?? facing;
  return `${HOW[how]} ${way ? WAYS[way] ?? way : 'straight ahead'} from the ${place}`;
}
const WAYS: Readonly<Record<string, string>> = {
  up: 'upwards', down: 'downwards', left: 'to the left', right: 'to the right',
  'up and left': 'up and to the left', 'up and right': 'up and to the right', 'down and left': 'down and to the left', 'down and right': 'down and to the right',
};

/** Minutes and seconds since the match began, as `--at=` and the page take them. */
export const timeOf = ({ stepsPerSecond }: Pick<Playback, 'stepsPerSecond'>, step: number) => clockTime(step / stepsPerSecond);
