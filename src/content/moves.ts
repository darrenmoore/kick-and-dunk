import alleyDunk from '../../content/moves/alley-dunk.json';
import alleyOop from '../../content/moves/alley-oop.json';
import bicycleKick from '../../content/moves/bicycle-kick.json';
import dodge from '../../content/moves/dodge.json';
import fakeShot from '../../content/moves/fake-shot.json';
import giveAndGo from '../../content/moves/give-and-go.json';
import header from '../../content/moves/header.json';
import jumpShot from '../../content/moves/jump-shot.json';
import megaDunk from '../../content/moves/mega-dunk.json';
import rainbowFlick from '../../content/moves/rainbow-flick.json';
import rocketKick from '../../content/moves/rocket-kick.json';
import slamDunk from '../../content/moves/slam-dunk.json';
import slamItBack from '../../content/moves/slam-it-back.json';
import slidingTackle from '../../content/moves/sliding-tackle.json';
import wallRun from '../../content/moves/wall-run.json';
import { checksFor } from './check.ts';
import { parseFiles } from './parse_files.ts';

/** What somebody can tune. Which of them a move uses, and for what, is up to its rule. Seconds, metres and metres a second. */
export interface MoveNumbers {
  /** Until it happens. 0 is at once. */
  windUp: number;
  /** After that, until she can do anything again. */
  recovery: number;
  reach: number;
  power: number;
  speed: number;
}

/** What is heard and seen. Names of files that may not be there yet: then nothing is. */
export interface Cue { sound: string | null; effect: string | null; words: string | null }

/** One move, as saved in content/moves/<id>.json. Every field is always there, because a saved game puts settings back one by one. */
export interface Move {
  version: 1;
  id: string;
  /** In the list of a combo. */
  name: string;
  /** When it can be done: an id from src/simulation/moves/moments.ts, which also says with which button. */
  moment: string;
  /** What it does: an id from src/simulation/moves/index.ts. */
  does: string;
  /** What the button says while it would start this. */
  hint: string;
  /** For the combo and Hype. */
  points: number;
  countsWhen: 'done' | 'scored';
  numbers: MoveNumbers;
  clip: string;
  /** How far through the clip, from 0 to 1, the ball is hit. */
  contact: number;
  trail: boolean;
  /** How fast the match runs during the wind-up. 1 is as usual. */
  slow: number;
  /** The big words when it goes in, in place of "Goal!" or "Hoop!". */
  scored: string | null;
  cues: { start: Cue; act: Cue; worked: Cue };
}

const { fail, object, name, slug, within } = checksFor('Move');
const SHARE = { min: 0, max: 1 };
const LONGEST = 24;

function orNull(value: unknown, field: string): string | null {
  return value === null ? null : name(value, field, LONGEST);
}

function cue(value: unknown, field: string): Cue {
  const { sound, effect, words } = object(value, field);
  return { sound: orNull(sound, `${field} sound`), effect: orNull(effect, `${field} effect`), words: orNull(words, `${field} words`) };
}

export function parseMove(value: unknown): Move {
  const m = object(value, 'file');
  const [numbers, cues] = [object(m.numbers, 'numbers'), object(m.cues, 'cues')];
  if (m.version !== 1) fail('version', '1');
  if (m.countsWhen !== 'done' && m.countsWhen !== 'scored') return fail('countsWhen', 'done or scored');
  if (typeof m.trail !== 'boolean') return fail('trail', 'true or false');
  const number = (key: keyof MoveNumbers, max: number) => within(numbers[key], key, { min: 0, max });
  return {
    version: 1,
    id: slug(m.id, 'id'),
    name: name(m.name, 'name', LONGEST),
    moment: slug(m.moment, 'moment'),
    does: slug(m.does, 'does'),
    hint: name(m.hint, 'hint', LONGEST),
    points: within(m.points, 'points', { min: 0, max: 1000 }),
    countsWhen: m.countsWhen,
    numbers: { windUp: number('windUp', 2), recovery: number('recovery', 5), reach: number('reach', 20), power: number('power', 40), speed: number('speed', 20) },
    clip: name(m.clip, 'clip', LONGEST),
    contact: within(m.contact, 'contact', SHARE),
    trail: m.trail,
    slow: within(m.slow, 'slow', { min: 0.1, max: 1 }),
    scored: orNull(m.scored, 'scored'),
    cues: { start: cue(cues.start, 'start'), act: cue(cues.act, 'act'), worked: cue(cues.worked, 'worked') },
  };
}

// By name and not with import.meta.glob, which Node does not have, and scripts/matches.mjs runs there. A test finds one that is missing here.
const files = {
  'bicycle-kick': bicycleKick, dodge, header, 'jump-shot': jumpShot, 'mega-dunk': megaDunk, 'rainbow-flick': rainbowFlick,
  'rocket-kick': rocketKick, 'slam-dunk': slamDunk, 'sliding-tackle': slidingTackle, 'wall-run': wallRun,
  'slam-it-back': slamItBack, 'give-and-go': giveAndGo, 'fake-shot': fakeShot, 'alley-oop': alleyOop, 'alley-dunk': alleyDunk,
};

/** Every move there is. A broken one is left out with a warning, and then nobody has it. This file must not use cfg(): config.ts reads it. */
export const moves: Record<string, Move> = Object.fromEntries(parseFiles(files, parseMove).map((move) => [move.id, move]));
