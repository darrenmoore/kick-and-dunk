import type { ClipId } from '../../presentation/animation/clips.ts';
import type { FaceId } from '../../presentation/characters/faces.ts';

export interface Dance {
  clip: ClipId;
  face: FaceId;
  /** How many beats one time round has. Her team joins in half of one late, which is what makes it look like a team. */
  beats: number;
}

/** What she and her team dance after a win, by id. A new one is a clip and an entry here. */
export const dances = {
  robot: { clip: 'robot', face: 'happy', beats: 4 },
  chicken: { clip: 'chicken', face: 'laughing', beats: 4 },
  disco: { clip: 'disco', face: 'cheeky', beats: 4 },
  floss: { clip: 'floss', face: 'laughing', beats: 4 },
  penguin: { clip: 'penguin', face: 'happy', beats: 4 },
  guitar: { clip: 'airGuitar', face: 'laughing', beats: 4 },
  twist: { clip: 'twist', face: 'cheeky', beats: 4 },
  'star-jumps': { clip: 'starJumps', face: 'laughing', beats: 2 },
} as const satisfies Readonly<Record<string, Dance>>;
