import type { Arena } from '../../content/arena.ts';
import { steeredBy } from '../../simulation/steering.ts';
import { buttonsIn } from './commands.ts';
import type { Entry, Shot, Story } from './story.ts';

/** Everything is said as it looks on the screen: up is away from the camera, and her team scores on the right. */

/** "1:23" */
export function clockTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds + 1e-6));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Which of nine parts of the pitch: "bottom right", "top", "middle". */
export function placeOf({ x, z }: { x: number; z: number }, { length, width }: Arena['pitch']): string {
  const across = x < -length / 6 ? 'left' : x > length / 6 ? 'right' : '';
  const down = z < -width / 6 ? 'top' : z > width / 6 ? 'bottom' : '';
  return [down, across].filter(Boolean).join(' ') || 'middle';
}

const WAYS = ['down', 'down and right', 'right', 'up and right', 'up', 'up and left', 'left', 'down and left'];

/** One of eight ways, or null for standing still. */
export function wayOf(x: number, z: number): string | null {
  if (Math.hypot(x, z) < 0.1) return null;
  const eighth = Math.round((Math.atan2(x, z) / (Math.PI * 2)) * 8);
  return WAYS[(eighth + 8) % 8] ?? null;
}

/** From this much, a shot counts as a powerful one. */
export const POWERFUL = 0.7;
/** How long shoot was held, the least first. */
export const CHARGES = ['a tap', '20 to 40%', '40 to 70%', '70 to 100%'] as const;
export const chargeOf = (charge: number): typeof CHARGES[number] =>
  (charge < 0.2 ? 'a tap' : charge < 0.4 ? '20 to 40%' : charge < POWERFUL ? '40 to 70%' : '70 to 100%');

const metres = (value: number) => `${Math.abs(value).toFixed(1)} m`;
const offMiddle = (z: number) => (Math.abs(z) < 0.15 ? 'level with the middle' : `${metres(z)} ${z < 0 ? 'above' : 'below'} the middle`);

const DID = { shot: 'Shot', throw: 'Threw', pass: 'Passed', run: 'Ran in' } as const;

/** How a ball was sent off, and what the keeper was doing. */
export function shotWords({ how, place, fromLine, fromMiddle, stick, facing, buttons, charge, keeper }: Shot, name: (id: string) => string): string[] {
  const lines = [`${DID[how]} from the ${place}: ${metres(fromLine)} from the goal line, ${offMiddle(fromMiddle)}`];
  const held = stick === undefined ? [`Facing ${facing}`]
    : [stick === null ? `Stick not held, facing ${facing}` : `Stick held ${stick}`, ...(buttons?.length ? [`buttons down: ${buttons.join(', ')}`] : [])];
  if (charge !== undefined) held.push(`charged ${Math.round(charge * 100)}%`);
  lines.push(held.join(', '));
  if (keeper) {
    lines.push(`Keeper ${name(keeper.player)} was ${offMiddle(keeper.fromMiddle)}, ${metres(keeper.fromLine)} ${keeper.fromLine < 0 ? 'behind' : 'in front of'} the line`
      + `${keeper.action === 'run' ? '' : ` (${keeper.action})`}`);
  }
  return lines;
}

const LOST = {
  tackled: (them: string) => `tackled by ${them}`,
  'taken by the keeper': (them: string) => `${them} took it off their feet`,
  'a pass went to them': (them: string) => `a pass went to ${them}`,
  'they got the shot': (them: string) => `${them} got the shot`,
  'it got away': (them: string) => `it got away, and ${them} had it`,
} as const;
const WHISTLES: Readonly<Record<string, string>> = { 'kick-off': 'Kick-off', 'half-time': 'Half-time', 'golden-goal': 'Golden goal', 'full-time': 'Full time' };

export const scoreWords = (score: Readonly<Record<string, number>>) => Object.entries(score).map(([team, points]) => `${team} ${points}`).join(', ');

/** "Ruby (played by Ann)", or only the name of somebody's own player. */
const whoWas = ({ player, person }: { player: string; person?: string | null }, name: (id: string) => string) =>
  (person === undefined ? name(player) : `${name(player)} (played by ${person === null ? 'the computer' : name(person)})`);

/** One line for what happened. */
export function entryWords(entry: Entry, name: (id: string) => string): string {
  switch (entry.kind) {
    case 'score': {
      const what = entry.into === 'goal' ? 'GOAL' : entry.long ? 'LONG HOOP' : 'HOOP';
      const who = entry.player === null ? '' : ` by ${whoWas({ ...entry, player: entry.player }, name)}`;
      return `${what} for ${entry.team}${who}${entry.ownGoal ? ' (own goal)' : ''}, ${entry.points} ${entry.points === 1 ? 'point' : 'points'}. Now ${scoreWords(entry.score)}`;
    }
    case 'save': return `Saved by ${whoWas(entry, name)}${entry.shot ? `, from ${whoWas(entry.shot, name)}` : ''}`;
    case 'near-miss': return `Near miss at the ${entry.side} end${entry.shot ? ` by ${whoWas(entry.shot, name)}` : ''}`;
    case 'switch': return entry.person === entry.player ? `${name(entry.person)} plays their own player again` : `${name(entry.person)} changed to ${name(entry.player)}`;
    case 'lost': return `${whoWas(entry, name)} lost the ball at the ${entry.place}: ${LOST[entry.how](name(entry.to))}`;
    case 'whistle': return WHISTLES[entry.why] ?? entry.why;
    case 'over': return entry.winner === null ? 'Over: a draw' : `Over: ${entry.winner} won`;
  }
}

/** The name on somebody's shirt, or their id if there is no name for it. */
export const namesOf = (cast: readonly { id: string; name: string }[]) => {
  const names = new Map(cast.map(({ id, name }) => [id, name]));
  return (id: string) => names.get(id) ?? id;
};

/** What `--at=` shows: every half second round a moment, and everything that happened in between. */
export function closeUp({ playback, commandAt }: Story, people: readonly string[], middle: number, name: (id: string) => string): string[] {
  const { stepsPerSecond, stateAt, events, first, last } = playback;
  const [from, to] = [Math.max(first, middle - 5 * stepsPerSecond), Math.min(last, middle + 5 * stepsPerSecond)];
  const time = (step: number) => `${clockTime(step / stepsPerSecond)}.${String(Math.floor(((step % stepsPerSecond) / stepsPerSecond) * 100)).padStart(2, '0')}`;
  const short = (value: number) => value.toFixed(1).replace(/^-0\.0$/, '0.0');
  const at = ({ x, z }: { x: number; z: number }) => `${short(x)},${short(z)}`;
  const lines: { step: number; text: string }[] = [];
  for (let step = Math.round(from); step <= to; step += stepsPerSecond / 2) {
    const { players, balls, clock } = stateAt(step);
    const ball = balls.map(({ position, held, holder }) => `ball ${at(position)} ${holder ? `${held} of ${name(holder)}` : `loose, ${position.y.toFixed(1)} up`}`).join('  ');
    const everybody = players.map(({ id, position, velocity, facing, action, charge, sprinting }) =>
      `${name(id)} ${at(position)} ${[action !== 'run' ? action : Math.hypot(velocity.x, velocity.z) < 0.4 ? 'standing' : 'running', sprinting ? 'rushing' : '', charge > 0 ? `charge ${Math.round(charge * 100)}%` : ''].filter(Boolean).join(' ')} facing ${wayOf(Math.sin(facing), Math.cos(facing))}`);
    lines.push({ step, text: [`${ball}${clock ? `  (${clock.phase}, ${clockTime(clock.seconds)} on the clock)` : ''}`, ...everybody].join('\n         ') });
  }
  for (const id of people) {
    let before = '';
    for (let step = Math.round(from); step <= to; step++) {
      const command = commandAt(steeredBy({ plays: playback.playsAt(step - 1) }, id), step);
      const down = command ? [wayOf(command.move.x, command.move.z) ?? '', ...buttonsIn(command)].filter(Boolean).join(' + ') || 'nothing' : '';
      if (down && down !== before) lines.push({ step, text: `> ${name(id)} holds ${down}` });
      before = down;
    }
  }
  for (const { step, ...event } of events) {
    if (step < from || step > to) continue;
    const { type, ...rest } = event;
    const more = Object.entries(rest).flatMap(([key, value]) =>
      (key === 'ball' || value === null ? [] : [key === 'at' && typeof value === 'object' ? `at ${at(value)}` : `${key} ${typeof value === 'string' ? name(value) : String(value)}`]));
    lines.push({ step, text: `* ${type}${more.length ? `: ${more.join(', ')}` : ''}` });
  }
  return lines.sort((one, two) => one.step - two.step).map(({ step, text }) => `${time(step).padStart(7)}  ${text}`);
}
