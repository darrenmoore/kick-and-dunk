import { cfg } from '../content/config.ts';
import { cameraViewIds } from '../content/lookup.ts';
import { type ChangeHow, isChangeHow } from '../simulation/steering.ts';

export interface Settings {
  quality: 'high' | 'low';
  /** How far the camera shakes, from 0 to 1. */
  shake: number;
  /** How much goes off after a score, from 0 to 1. */
  effects: number;
  /** Less movement: nothing flies about, shakes or slows down. */
  calm: boolean;
  /** A pass that is meant for somebody helps them to get to it, and so does a loose ball close by. */
  ballHelp: boolean;
  /** Something unexpected may happen in a match: a star, golden hoops, a last chance. */
  surprises: boolean;
  /** By profile, how somebody changes player. Whoever is not in it does not: her own player is the point for her. */
  changePlayer: Readonly<Record<string, ChangeHow>>;
  /** How the camera follows a match: an id from `views` in content/config/camera.json. */
  view: string;
}

const KEY = 'kick-and-dunk.settings';

const isShare = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1;

/** Only what has been chosen on this computer, so that everything else goes on following the usual. */
function remembered(): Partial<Settings> {
  const chosen: Partial<Settings> = {};
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return chosen;
    const { quality, shake, effects, calm, ballHelp, surprises, changePlayer, view }: Record<string, unknown> = { ...saved };
    if (quality === 'high' || quality === 'low') chosen.quality = quality;
    if (isShare(shake)) chosen.shake = shake;
    if (isShare(effects)) chosen.effects = effects;
    if (typeof calm === 'boolean') chosen.calm = calm;
    if (typeof ballHelp === 'boolean') chosen.ballHelp = ballHelp;
    if (typeof surprises === 'boolean') chosen.surprises = surprises;
    if (typeof changePlayer === 'object' && changePlayer !== null) {
      chosen.changePlayer = Object.fromEntries(Object.entries(changePlayer).filter((each): each is [string, ChangeHow] => isChangeHow(each[1])));
    }
    if (typeof view === 'string' && cameraViewIds().includes(view)) chosen.view = view;
  } catch (error) {
    console.warn('The settings from last time would not load:', error);
  }
  return chosen;
}

/** How strong this computer likes the picture. How loud it likes the sound is in `volumes`, next door in sound.ts. */
function createSettings() {
  const usual: Settings = {
    quality: cfg('game.settings.quality') === 'low' ? 'low' : 'high',
    shake: cfg('game.settings.shake'),
    effects: cfg('game.settings.effects'),
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ballHelp: cfg('game.settings.ballHelp'),
    surprises: cfg('game.settings.surprises'),
    changePlayer: {},
    view: cfg('camera.default'),
  };
  let chosen = remembered();
  let now: Settings = { ...usual, ...chosen };
  const listeners = new Set<() => void>();
  // Graphics are also shown in the tools, which know nothing of these settings, so they look for this instead.
  const tellGraphics = () => { document.documentElement.dataset.calm = String(now.calm); };
  tellGraphics();

  return {
    get: (): Readonly<Settings> => now,
    set(change: Partial<Settings>) {
      chosen = { ...chosen, ...change };
      now = { ...usual, ...chosen };
      tellGraphics();
      try {
        localStorage.setItem(KEY, JSON.stringify(chosen));
      } catch (error) {
        console.warn('The settings could not be remembered:', error);
      }
      for (const listener of listeners) listener();
    },
    /** Called after every change. Returns the function that stops it. */
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const settings = createSettings();
