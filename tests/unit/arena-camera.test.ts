import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Arena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { aimArenaCamera, cameraForWholePitch } from '../../src/presentation/arena/camera.ts';

const { length, width, fieldOfView } = cfg('arenas.limits');
const sizes = [length.min, length.max].flatMap((long) => [width.min, width.max].map((wide) => [long, wide] as const));

describe.each(savedArenas().map((arena) => [arena.id, arena] as const))('fitting the whole pitch in, from %s', (_id, saved) => {
  it.each(sizes)('shows both goals and all of a %d x %d pitch', (long, wide) => {
    const arena: Arena = {
      ...saved,
      pitch: { length: long, width: wide, corner: 0 },
      camera: { ...saved.camera, fieldOfView: fieldOfView.min },
    };
    const camera = new PerspectiveCamera(fieldOfView.min, 16 / 9);
    aimArenaCamera(camera, { ...arena, camera: cameraForWholePitch(arena) });
    camera.updateMatrixWorld();

    for (const [x, z] of [[long / 2, wide / 2], [long / 2 + arena.goal.depth, arena.goal.width / 2]] as const) {
      const seen = new Vector3(x, 0, z).project(camera);
      expect(seen.x).toBeLessThan(1);
      expect(seen.y).toBeGreaterThan(-1);
    }
  });
});
