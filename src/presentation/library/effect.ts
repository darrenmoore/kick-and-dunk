import type { Object3D } from 'three';
import type { Random } from '../../core/random.ts';
import type { Quality } from '../arena/piece.ts';

/** How one playing of an effect differs from the next. */
export interface EffectLook {
  /** Usually the shirt colour of whoever did it. */
  color: string;
  /** From 0 for the gentlest to 1. */
  strength: number;
  /** For one that can draw several things: which. */
  picture?: string;
}

export interface BuiltEffect {
  /** Everything it draws, around 0,0,0. Its geometry, materials and textures are freed for it. */
  object: Object3D;
  /** Called before each playing, because one that has finished is used again. */
  start(look: EffectLook): void;
  /**
   * Shows it as it is `age` seconds after the start. Work everything out from `age`, never from the last
   * frame, so that the library can slow it down and stop it anywhere.
   */
  draw(age: number): void;
}

/**
 * Something that happens once and is over: a burst, a puff, a shower. One file each in effects/, with the
 * effect as its default export. The file's name is the name it is played by.
 */
export interface Effect {
  label: string;
  /** How long it lasts. Read from settings each time, so that it can be tuned while running. */
  seconds(): number;
  /** Where the library shows it: on a ball in the middle of the pitch, or just in front of a goal. */
  shownAt: 'ball' | 'goal';
  /** How much room the close-up view needs. 1 fits a player. */
  closeUp: number;
  build(context: { random: Random; quality: Quality }): BuiltEffect;
}
