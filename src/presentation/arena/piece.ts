import type { Object3D } from 'three';
import type { Arena, Place } from '../../content/arena.ts';

/** One thing about a piece that can be changed in the arena tool, which makes the control for it. */
export type Setting =
  | { kind: 'number'; label: string; default: number; min: number; max: number; step: number }
  | { kind: 'color'; label: string; default: string }
  | { kind: 'switch'; label: string; default: boolean }
  | { kind: 'choice'; label: string; default: string; options: Readonly<Record<string, string>> };

export type Settings = Readonly<Record<string, Setting>>;

type Value<S extends Setting> = S extends { kind: 'number' } ? number : S extends { kind: 'switch' } ? boolean : string;
export type Values<S extends Settings> = { readonly [K in keyof S]: Value<S[K]> };

export type Quality = 'low' | 'high';

export interface PieceContext<S extends Settings = Settings> {
  /** For fitting round the pitch: read sizes from here, never assume them. */
  arena: Arena;
  /** Everywhere this piece stands. Share geometry between them, or use an InstancedMesh for many. */
  places: readonly Place[];
  settings: Values<S>;
  quality: Quality;
}

export interface BuiltPiece {
  /** Everything it draws. Its geometry, materials and textures are freed for it. */
  object: Object3D;
  /** Called every frame, for things that move. Looks only: it must never change what happens in play. */
  update?(seconds: number): void;
  /** How exciting the match is, from 0 to 1. Only in play, and whenever it changes. Without it a piece looks as it is set. */
  onExcited?(how: number): void;
  /** Someone scored at this end. */
  onScore?(side: 'left' | 'right'): void;
  /** A hard shot hit the goal's frame at this end. */
  onClang?(side: 'left' | 'right'): void;
}

/**
 * A piece of scenery, or how a playable element looks. One file each in scenery/ or elements/, with
 * the piece as its default export. The file's name is the name used in content/arenas/<id>.json.
 */
export interface Piece<S extends Settings = Settings> {
  label: string;
  settings: S;
  /** Where the arena tool puts it when it is switched on, if the usual place, all zeros, is no good. */
  startsAt?: Partial<Place>;
  build(context: PieceContext<S>): BuiltPiece;
}

/** Only here so a piece gets its own settings typed: settings.height is a number, and so on. */
export const definePiece = <const S extends Settings>(piece: Piece<S>): Piece<S> => piece;

export interface FloorColor { label: string; default: string }

/** How a floor looks. One file each in floors/, named as in an arena's floor.style. */
export interface FloorStyle {
  label: string;
  /** What each of an arena's floor.colors means to this floor, in the same order. */
  colors: readonly FloorColor[];
  /** Lies flat at y = 0 and covers the pitch, the goals and some way past them. */
  build(arena: Arena, quality: Quality): Object3D;
}
