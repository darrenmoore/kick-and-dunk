import { checksFor, freeId } from './check.ts';
import { cfg } from './config.ts';

/** Where one copy of a piece stands. Turn is in degrees; size 1 is as designed. */
export interface Place { x: number; y: number; z: number; turn: number; size: number }

/**
 * Something added to an arena: a named piece from a registry, everywhere it stands, and any settings
 * that differ from the piece's own defaults. The piece decides what its settings mean.
 */
export interface Item {
  piece: string;
  places: Place[];
  settings: Record<string, number | string | boolean>;
  /** Switched off in the arena tool. It is neither seen nor part of play, but its places are kept for later. */
  hidden?: true;
}

/** Sun and sky. The sun shines from sunFrom towards the middle; only its direction counts. */
export interface Light {
  sky: string;
  ground: string;
  skyStrength: number;
  sun: string;
  sunStrength: number;
  sunFrom: { x: number; y: number; z: number };
}

/** One arena, as saved in content/arenas/<id>.json. Metres; +X runs to the right-hand goal, +Z to the camera. */
export interface Arena {
  version: 1;
  id: string;
  name: string;
  pitch: { length: number; width: number; corner: number };
  walls: { height: number; bounce: number };
  goal: { width: number; height: number; depth: number };
  /**
   * The rim's height and radius, and how far its middle stands out from the end wall. Turn swings the
   * backboard round the rim towards the camera, in degrees, because straight on it would be seen edge first.
   */
  hoop: { height: number; radius: number; reach: number; turn: number };
  /** The style is a name from the floor registry in presentation. Grip and bounce change how it plays. */
  floor: { style: string; colors: string[]; grip: number; bounce: number };
  colors: { lines: string; left: string; right: string; sides: string };
  camera: { height: number; distance: number; fieldOfView: number };
  light: Light;
  /** Only for looks: never touches the ball or the players, and low quality may leave it out. */
  scenery: Item[];
  /** Part of play, such as boost pads and barriers. Always present, whatever the quality. */
  elements: Item[];
}

const { fail, object, list, name, slug, color, within } = checksFor('Arena');

// Far enough for a skyline, near enough to catch a slipped decimal point.
const ANYWHERE = { min: -500, max: 500 };
const TURN = { min: -360, max: 360 };
const SIZE = { min: 0.05, max: 50 };
export const AT_THE_MIDDLE: Place = { x: 0, y: 0, z: 0, turn: 0, size: 1 };

function parseItem(value: unknown, field: string): Item {
  const item = object(value, field);
  const piece = slug(item.piece, `${field} piece`);
  const settings = object(item.settings ?? {}, `${piece} settings`);
  for (const [key, setting] of Object.entries(settings)) {
    if (!['number', 'string', 'boolean'].includes(typeof setting)) fail(`${piece} ${key}`, 'a number, some text, or true or false');
  }
  if (!['undefined', 'boolean'].includes(typeof item.hidden)) fail(`${piece} hidden`, 'true or false');
  return {
    piece,
    settings: settings as Item['settings'],
    // Left-out values are the usual ones, so a file edited by hand can say only { "x": 4 }.
    places: list(item.places ?? [{}], `${piece} places`).map((entry) => {
      const place = { ...AT_THE_MIDDLE, ...object(entry, `${piece} place`) };
      return {
        x: within(place.x, `${piece} x`, ANYWHERE),
        y: within(place.y, `${piece} y`, ANYWHERE),
        z: within(place.z, `${piece} z`, ANYWHERE),
        turn: within(place.turn, `${piece} turn`, TURN),
        size: within(place.size, `${piece} size`, SIZE),
      };
    }),
    ...(item.hidden ? { hidden: true } : {}),
  };
}

export const arenaId = (name: string, taken: readonly string[]) => freeId(name, taken, 'arena');

export function parseArena(value: unknown): Arena {
  const limits = cfg('arenas.limits');
  const a = object(value, 'file');
  const part = (key: string) => object(a[key], key);
  const pitch = part('pitch');
  const walls = part('walls');
  const goal = part('goal');
  const hoop = part('hoop');
  const floor = part('floor');
  const colors = part('colors');
  const camera = part('camera');
  const light = part('light');
  const sunFrom = object(light.sunFrom, 'sun direction');

  if (a.version !== 1) fail('version', '1');
  const arena: Arena = {
    version: 1,
    id: slug(a.id, 'id'),
    name: name(a.name, 'name', limits.nameLength),
    pitch: {
      length: within(pitch.length, 'pitch length', limits.length),
      width: within(pitch.width, 'pitch width', limits.width),
      corner: within(pitch.corner, 'pitch corner', limits.corner),
    },
    walls: {
      height: within(walls.height, 'wall height', limits.wallHeight),
      bounce: within(walls.bounce, 'wall bounce', limits.bounce),
    },
    goal: {
      width: within(goal.width, 'goal width', limits.goalWidth),
      height: within(goal.height, 'goal height', limits.goalHeight),
      depth: within(goal.depth, 'goal depth', limits.goalDepth),
    },
    hoop: {
      height: within(hoop.height, 'hoop height', limits.hoopHeight),
      radius: within(hoop.radius, 'hoop radius', limits.hoopRadius),
      reach: within(hoop.reach, 'hoop reach', limits.hoopReach),
      turn: within(hoop.turn, 'hoop turn', limits.hoopTurn),
    },
    floor: {
      style: slug(floor.style, 'floor style'),
      colors: list(floor.colors, 'floor colours').map((c) => color(c, 'floor colours')),
      grip: within(floor.grip, 'floor grip', limits.grip),
      bounce: within(floor.bounce, 'floor bounce', limits.bounce),
    },
    colors: {
      lines: color(colors.lines, 'line colour'),
      left: color(colors.left, 'left colour'),
      right: color(colors.right, 'right colour'),
      sides: color(colors.sides, 'side colour'),
    },
    camera: {
      height: within(camera.height, 'camera height', limits.cameraHeight),
      distance: within(camera.distance, 'camera distance', limits.cameraDistance),
      fieldOfView: within(camera.fieldOfView, 'camera field of view', limits.fieldOfView),
    },
    light: {
      sky: color(light.sky, 'sky light'),
      ground: color(light.ground, 'ground light'),
      skyStrength: within(light.skyStrength, 'sky strength', limits.lightStrength),
      sun: color(light.sun, 'sun colour'),
      sunStrength: within(light.sunStrength, 'sun strength', limits.lightStrength),
      sunFrom: {
        x: within(sunFrom.x, 'sun x', limits.sunAcross),
        y: within(sunFrom.y, 'sun height', limits.sunHeight),
        z: within(sunFrom.z, 'sun z', limits.sunAcross),
      },
    },
    scenery: list(a.scenery, 'scenery').map((item) => parseItem(item, 'scenery')),
    elements: list(a.elements, 'elements').map((item) => parseItem(item, 'elements')),
  };

  // Each number can be fine alone and still make an arena nobody can score in.
  if (arena.goal.width + 2 * arena.pitch.corner > arena.pitch.width) fail('goal', 'narrow enough to fit between the corners');
  if (arena.hoop.height <= arena.goal.height) fail('hoop height', 'above the goal');
  if (arena.hoop.reach <= arena.hoop.radius) fail('hoop reach', 'more than its radius, to clear the backboard');
  return arena;
}
