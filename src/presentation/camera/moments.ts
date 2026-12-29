import { MathUtils } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { cameraMoment } from '../../content/lookup.ts';
import type { Vec3 } from '../../simulation/types.ts';
import { mixStands, placedBy, type Stand, withinScenery } from './stand.ts';

type Entry = ReturnType<typeof cameraMoment>;
type Shot = Entry['angles'][number]['from'];

/** Somebody nearer than this to the line of sight, in metres, is in the way. */
const IN_THE_WAY = 0.75;

/** Whose turn it is among the angles of each moment. Kept from match to match, so that the next one does not begin the same. */
const turns = new Map<string, number>();

export interface About {
  /** Who it is about. It goes along with them. */
  player?: string;
  /** Who is seen before them. It goes over to `player` as `then` in the entry says. */
  first?: string;
  /** Or a spot on the ground. The middle of the pitch if both are left out. */
  at?: Vec3;
}

const MIDDLE: Vec3 = { x: 0, y: 0, z: 0 };

/** One big moment: how much of the picture it has by now, and where its camera stands. All of it is in content/config/camera.json. */
export function createMoment(arena: Arena, id: string, { player, first, at = MIDDLE }: About) {
  const entry: Entry = cameraMoment(id);
  const until = entry.after + entry.in + entry.hold;
  let age = 0;
  let amount = entry.in > 0 ? 0 : 1;
  let leaving = false;
  let outSeconds = entry.out;
  let feet = at;
  let angle: Entry['angles'][number] | undefined;
  /** An angle looks towards the middle of the pitch, so it is the other way round on the left. */
  let way = 1;

  const middleOf = ({ x, y, z }: Vec3): Vec3 => ({ x, y: y + cfg('game.player.height') / 2, z });

  function standOf({ turn, down, tall, across, low, wider }: Shot, slope: number): Stand {
    const wide = slope * wider;
    return {
      turn: MathUtils.degToRad(turn) * way, down: MathUtils.degToRad(down), across: across * way, up: -low, slope: wide,
      depth: cfg('game.player.height') / (2 * wide * tall),
    };
  }

  /** The next angle in turn from which nobody stands in front of whoever it is about. */
  function choose(others: readonly Vec3[], slope: number, aspect: number) {
    const { angles } = entry;
    const turn = turns.get(id) ?? 0;
    const inTurn = angles.map((_, i) => (turn + i) % angles.length);
    const spot = middleOf(feet);
    const isClear = (i: number) => {
      const shot = angles[i]?.to;
      if (!shot) return false;
      // Only a person can be hidden, and not a spot where people stand.
      if (player === undefined) return true;
      const { position } = placedBy(spot, withinScenery(arena, spot, standOf(shot, slope), aspect, cfg('camera.keepIn.aboveCrowd')), aspect);
      const [x, z] = [position.x - spot.x, position.z - spot.z];
      return others.every((other) => {
        const share = ((other.x - spot.x) * x + (other.z - spot.z) * z) / (x * x + z * z);
        return share <= 0 || share >= 1 || Math.hypot(other.x - spot.x - x * share, other.z - spot.z - z * share) > IN_THE_WAY;
      });
    };
    const chosen = inTurn.find(isClear) ?? inTurn[0];
    if (chosen === undefined) return;
    turns.set(id, chosen + 1);
    angle = angles[chosen];
    way = feet.x < 0 ? -1 : 1;
  }

  return {
    id,
    player,
    first,
    /** From 0 to 1: how far it has gone over from `first` to `player`. */
    get passed(): number {
      const { from, seconds } = cfg('camera.passesOn');
      return first === undefined ? 1 : MathUtils.smoothstep(age, from, from + seconds);
    },
    /** From 0 to 1. Starts and stops gently. */
    get share(): number { return MathUtils.smoothstep(amount, 0, 1); },
    /** What to multiply `near` of the view by. 1 when it is about another place to stand. */
    get push(): number { return MathUtils.lerp(1, entry.push, MathUtils.smoothstep(amount, 0, 1)); },
    /** Another place to stand, and not only nearer. */
    hasAngles: entry.angles.length > 0,
    get isOver(): boolean { return amount <= 0 && (leaving || age > until); },
    /** There is something of it to see, and it is not on its way out. */
    get isShowing(): boolean { return !leaving && age >= entry.after && age < until; },
    /** Has not got to where it is going yet. */
    get isComing(): boolean { return !leaving && age < entry.after + entry.in; },
    /** The match waits for it. */
    get holds(): boolean { return entry.waits && !leaving && age < until; },

    /** Off it goes, at once and quickly. */
    stop(): void {
      if (leaving) return;
      leaving = true;
      outSeconds = Math.min(entry.out, cfg('camera.cutSeconds'));
    },
    goOn(seconds: number): void {
      age += seconds;
      if (leaving || age >= until) amount = Math.max(0, amount - seconds / outSeconds);
      else if (age >= entry.after) amount = entry.in > 0 ? Math.min(1, amount + seconds / entry.in) : 1;
    },
    /**
     * The view's own camera with this over it. `where` is the player it is about, if they are to be followed now, and `others` everybody
     * else. `slope` is that of the whole pitch.
     */
    over(from: (spot: Vec3) => Stand, where: Vec3 | undefined, others: readonly Vec3[], slope: number, aspect: number) {
      if (where) feet = { ...where };
      if (amount <= 0) return undefined;
      if (!angle) choose(others, slope, aspect);
      if (!angle) return undefined;
      const spot = middleOf(feet);
      const gone = MathUtils.clamp((age - entry.after) / (until + entry.out - entry.after), 0, 1);
      // Already moving when it is first seen, and gently to its end.
      const drift = (gone + MathUtils.smoothstep(gone, 0, 1)) / 2;
      const shot = mixStands(standOf(angle.from, slope), standOf(angle.to, slope), drift);
      const { share } = this;
      const room = cfg('camera.keepIn.aboveCrowd') * share;
      const stand = withinScenery(arena, spot, mixStands(from(spot), withinScenery(arena, spot, shot, aspect, room), share), aspect, room);
      return { ...placedBy(spot, stand, aspect), depth: stand.depth };
    },
  };
}
export type Moment = ReturnType<typeof createMoment>;
