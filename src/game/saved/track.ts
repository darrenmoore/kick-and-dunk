import type { BallState, Clock, MatchState, PlayerState } from '../../simulation/types.ts';
import { createRuns, createWholeNumbers, numbersIn, wordsIn } from './runs.ts';

/**
 * Where everybody and every ball were, ten times a second. Lengths are in centimetres, turns in degrees, and energy and charge in
 * hundredths, and so is how far somebody is through a move. See runs.ts for how each line is written.
 */
export interface PackedTrack {
  /** The step of the first moment and the steps from each to the next. */
  first: number;
  every: number;
  players: Readonly<Record<string, PackedLines>>;
  balls: readonly PackedLines[];
  /** Null in practice. */
  clock: PackedLines | null;
}
type PackedLines = Readonly<Record<string, string>>;

/** Ten times a second. */
export const TRACK_EVERY = 6;
/** For nobody. No player can be called this. */
const NOBODY = '-';

type Kind = 'number' | 'word';
const PLAYER = {
  x: 'number', y: 'number', z: 'number', facing: 'number', action: 'word', began: 'number', energy: 'number', charge: 'number', sprinting: 'word',
  move: 'word', through: 'number',
} as const satisfies Record<string, Kind>;
const BALL = { x: 'number', y: 'number', z: 'number', held: 'word', holder: 'word', live: 'word' } as const satisfies Record<string, Kind>;
const CLOCK = {
  phase: 'word', began: 'number', half: 'number', seconds: 'number', golden: 'word', startsIn: 'number', winner: 'word',
} as const satisfies Record<string, Kind>;

type Lines = Readonly<Record<string, Kind>>;
type Row<L extends Lines> = { [Name in keyof L]: L[Name] extends 'number' ? number : string };

function createLines<L extends Lines>(lines: L) {
  const names = Object.keys(lines);
  const columns = names.map((name) => (lines[name] === 'number' ? createWholeNumbers() : createRuns()));
  return {
    add(row: Row<L>): void {
      names.forEach((name, i) => {
        const [column, value] = [columns[i], row[name]];
        if (column && 'length' in column) column.add(String(value));
        else column?.add(Number(value));
      });
    },
    pack: (): PackedLines => Object.fromEntries(names.map((name, i) => [name, columns[i]?.text() ?? ''])),
  };
}

function rowsIn<L extends Lines>(lines: L, packed: PackedLines): Row<L>[] {
  const rows: Record<string, number | string>[] = [];
  for (const [name, kind] of Object.entries(lines)) {
    const values = kind === 'number' ? numbersIn(packed[name] ?? '') : wordsIn(packed[name] ?? '');
    values.forEach((value, i) => void ((rows[i] ??= {})[name] = value));
  }
  return rows as Row<L>[];
}

/** One part of a track, while it is being written down. */
export function createTrack({ players, balls, clock }: MatchState, stepsPerSecond: number) {
  const playerLines = players.map(({ id }) => ({ id, lines: createLines(PLAYER) }));
  const ballLines = balls.map(() => createLines(BALL));
  const clockLines = clock && createLines(CLOCK);
  let first = 0;
  let count = 0;
  const steps = (seconds: number) => seconds * stepsPerSecond;
  return {
    add(state: MatchState): void {
      if (!count++) first = state.tick;
      state.players.forEach((player, i) => playerLines[i]?.lines.add({
        x: player.position.x * 100,
        y: player.position.y * 100,
        z: player.position.z * 100,
        facing: (player.facing * 180) / Math.PI,
        action: player.action,
        began: state.tick - steps(player.actionTime),
        energy: player.energy * 100,
        charge: player.charge * 100,
        sprinting: String(player.sprinting),
        move: player.move?.id ?? NOBODY,
        through: (player.move?.through ?? 0) * 100,
      }));
      state.balls.forEach((ball, i) => ballLines[i]?.add({
        x: ball.position.x * 100,
        y: ball.position.y * 100,
        z: ball.position.z * 100,
        held: ball.held,
        holder: ball.holder ?? NOBODY,
        live: String(ball.live),
      }));
      if (state.clock) clockLines?.add({
        phase: state.clock.phase,
        began: state.tick - steps(state.clock.phaseTime),
        half: state.clock.half,
        seconds: state.clock.seconds * 10,
        golden: String(state.clock.golden),
        startsIn: (state.clock.startsIn ?? 0) * 10,
        winner: state.clock.winner ?? NOBODY,
      });
    },
    pack: (): PackedTrack => ({
      first,
      every: TRACK_EVERY,
      players: Object.fromEntries(playerLines.map(({ id, lines }) => [id, lines.pack()])),
      balls: ballLines.map((lines) => lines.pack()),
      clock: clockLines?.pack() ?? null,
    }),
  };
}

/** One moment out of a track. What a match knows and a track does not, such as speeds, is for playback.ts to work out. */
export interface Moment {
  step: number;
  players: Pick<PlayerState, 'id' | 'position' | 'facing' | 'action' | 'actionTime' | 'energy' | 'charge' | 'sprinting' | 'move'>[];
  balls: Pick<BallState, 'position' | 'held' | 'holder' | 'live'>[];
  clock: Clock | null;
}

/** Games from before there were moves have no such line. Where it was going is not written down. */
const moveIn = ({ move, through }: Partial<Row<typeof PLAYER>>): PlayerState['move'] =>
  (move && move !== NOBODY ? { id: move, through: (through ?? 0) / 100, to: null } : null);
const nobodyIsNull = (word: string) => (word === NOBODY ? null : word);
const HELD: readonly BallState['held'][] = ['free', 'feet', 'hands'];

export function momentsIn({ first, every, players, balls, clock }: PackedTrack, stepsPerSecond: number): Moment[] {
  const playerRows = Object.entries(players).map(([id, packed]) => ({ id, rows: rowsIn(PLAYER, packed) }));
  const ballRows = balls.map((packed) => rowsIn(BALL, packed));
  const clockRows = clock && rowsIn(CLOCK, clock);
  const count = playerRows[0]?.rows.length ?? 0;
  return Array.from({ length: count }, (_, i): Moment => {
    const step = first + i * every;
    const time = clockRows?.[i];
    return {
      step,
      players: playerRows.flatMap(({ id, rows }) => {
        const row = rows[i];
        return row ? [{
          id,
          position: { x: row.x / 100, y: row.y / 100, z: row.z / 100 },
          facing: (row.facing * Math.PI) / 180,
          action: row.action as PlayerState['action'],
          actionTime: (step - row.began) / stepsPerSecond,
          energy: row.energy / 100,
          charge: row.charge / 100,
          sprinting: row.sprinting === 'true',
          move: moveIn(row),
        }] : [];
      }),
      balls: ballRows.flatMap((rows) => {
        const row = rows[i];
        return row ? [{
          position: { x: row.x / 100, y: row.y / 100, z: row.z / 100 },
          held: HELD.find((held) => held === row.held) ?? 'free',
          holder: nobodyIsNull(row.holder),
          live: row.live === 'true',
        }] : [];
      }),
      clock: time ? {
        phase: time.phase as Clock['phase'],
        phaseTime: (step - time.began) / stepsPerSecond,
        half: time.half,
        seconds: time.seconds / 10,
        golden: time.golden === 'true',
        ...(time.startsIn > 0 ? { startsIn: time.startsIn / 10 } : {}),
        winner: nobodyIsNull(time.winner),
      } : null,
    };
  });
}
