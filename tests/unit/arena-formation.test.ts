import { describe, expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { startingSpots } from '../../src/simulation/formation.ts';

const [arena] = savedArenas();

/** Every number up to the most she can choose, because a team that has lost a player plays with who is left. */
const sizes = Array.from({ length: Math.max(...cfg('matchTypes.choices.playersPerSide')) }, (_, i) => i + 1);

describe.each(sizes)('%i players a side', (count) => {
  const left = startingSpots(arena!, 'left', count);
  const right = startingSpots(arena!, 'right', count);

  it('starts everyone in their own half, inside the lines', () => {
    expect(left).toHaveLength(count);
    for (const { x, z } of left) {
      expect(x).toBeLessThan(0);
      expect(x).toBeGreaterThan(-arena!.pitch.length / 2);
      expect(Math.abs(z)).toBeLessThan(arena!.pitch.width / 2);
    }
  });

  it('is fair: the other side is the same, turned half way round', () => {
    right.forEach(({ role, x, z }, i) => {
      expect(role).toBe(left[i]!.role);
      expect(x).toBeCloseTo(-left[i]!.x);
      expect(z).toBeCloseTo(-left[i]!.z);
    });
  });
});
