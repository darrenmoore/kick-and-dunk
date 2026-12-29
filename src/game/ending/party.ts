import type { Random } from '../../core/random.ts';
import type { ClipId } from '../../presentation/animation/clips.ts';
import type { FaceId } from '../../presentation/characters/faces.ts';
import type { Result } from '../../presentation/graphics/result.ts';
import type { EffectLook } from '../../presentation/library/effect.ts';
import type { CastMember, Follow, View } from '../../presentation/showcase.ts';
import type { nightStreet } from '../night_street.ts';
import type { Story } from './story.ts';

export type Ending = Result['ending'];
export type Place = Omit<CastMember, 'character'>;
export interface Point { x: number; y: number; z: number }

/** One of the players: her, one of the rest of her team, or one of the others. The first of each is 0. */
export interface Who { side: 'mine' | 'mates' | 'others'; i: number }

/** What a party can use while it goes on. Everybody is asked for by id. */
export interface Stage {
  mine: string;
  mates: readonly string[];
  others: readonly string[];
  /** The colour of her team, its animal, and the number on her shirt. */
  color: string;
  badge: string;
  number: number;
  /** How much she wants to go off, from 0 to 1, and whether it should be a calm picture. */
  effects: number;
  calm: boolean;
  random: Random;
  /** Later, in seconds from now. */
  in(after: number, run: () => void): void;
  /** Now, and again every so many seconds for as long as she looks. */
  every(seconds: number, run: (time: number) => void): void;
  /** Sets off an effect. One that `follows` somebody goes where they go, and `at` is then counted from there. */
  effect(id: string, at: Point, look?: Partial<EffectLook>, follows?: Follow): void;
  play(clip: ClipId, who?: string): void;
  face(face: FaceId, who?: string): void;
  /** Everybody starts the dance that was chosen: her first, then her team, half a beat late, and the others clap. */
  dance(): void;
  /** Both nets, boards and the crowd, as after a goal. */
  cheer(): void;
  /** The dark over a gloomy one lifts. */
  brighten(): void;
  /** One of the sounds in content/audio/. */
  sound(id: string): void;
}

/** One way for a match to end. One file each in parties/, with the party as its default export; the file's name is its id. */
export interface Party {
  /** What it is, for whoever is looking for one. */
  label: string;
  ending: Ending;
  /** Only after something special, and then before any other. Without this it can come at any time. */
  special?(after: { story: Story; wins: number; inARow: number }): boolean;
  /** Only turns up when this is so, and then it is one of many. Without this it always may. */
  suits?(after: { story: Story; wins: number; inARow: number }): boolean;
  /**
   * Where the camera is, from settings, so that it can be tuned. It comes in from `from`, which takes `seconds`: another side for each party.
   */
  view(): View & { from?: Readonly<Point>; seconds?: number };
  /** The street in other colours. */
  street?(): Parameters<typeof nightStreet>[0];
  /** Who stands where, the nearest first. More than there are players is fine: whoever was not in the match joins in. */
  places: { mine: Place; mates: readonly Place[]; others: readonly Place[] };
  /**
   * Where somebody is after so many seconds, for those who go anywhere. Worked out from the time alone, so that a test can
   * see that nothing ever covers her face.
   */
  moves?(who: Who, seconds: number, calm: boolean): Partial<Point & { turn: number }> | undefined;
  /** How far the camera goes along with that. */
  follows?(seconds: number, calm: boolean): Point;
  /** Nobody dances the dance that was chosen: they have their hands full, or it is not that sort of party. */
  still?: true;
  /** Darker round her at first, until `brighten()`. */
  gloomy?: true;
  /** How many of each effect are ever on at once. They are made before anybody sees the picture. */
  needs: Readonly<Record<string, number>>;
  /** As it comes into sight. */
  begin(stage: Stage): void;
}

// Every file is found by itself, so adding one means adding a file.
export const parties: Readonly<Record<string, Party>> = Object.fromEntries(
  Object.entries(import.meta.glob<Party>('./parties/*.ts', { eager: true, import: 'default' }))
    .map(([path, party]) => [path.replace(/^.*\/|\.ts$/g, ''), party]),
);
