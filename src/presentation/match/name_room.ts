/** A place in the picture, in shares of half its height, so that it is the same on a screen of any shape. */
export interface Box { left: number; right: number; low: number; high: number }
export interface Spot { x: number; y: number }
/** A ball, and how far from its middle it reaches. */
export interface Round extends Spot { half: number }
export interface Wish extends Box { of: string; isSeen: boolean }
/** Something that no name may lie on, except that of the player it belongs to. */
export interface Taken extends Box { of?: string }

/** Up and down it needs less room, or a name would never come back beside somebody just as tall. */
const UP_AND_DOWN = 0.3;
const overlaps = (one: Box, other: Box, room: number): boolean =>
  one.left - room < other.right && one.right + room > other.left && one.low - room * UP_AND_DOWN < other.high && one.high + room * UP_AND_DOWN > other.low;

const holds = ({ left, right, low, high }: Box, { x, y, half }: Round): boolean =>
  x > left - half && x < right + half && y > low - half && y < high + half;

/**
 * Which of the small names there is room for: `clear`, `faint` because a ball is there, or `none`. The first in the list goes first.
 * One that is away needs `more` room to come back, so that it does not flicker.
 */
export function roomForNames(wishes: readonly Wish[], { taken, balls, more }: {
  taken: readonly Taken[]; balls: readonly Round[]; more: number;
}): ('clear' | 'faint' | 'none')[] {
  const full: Taken[] = [...taken];
  return wishes.map((wish) => {
    const room = wish.isSeen ? 0 : more;
    if (full.some((other) => other.of !== wish.of && overlaps(wish, other, room))) return 'none';
    full.push(wish);
    return balls.some((ball) => holds(wish, ball)) ? 'faint' : 'clear';
  });
}
