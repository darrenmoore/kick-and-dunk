import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { cameraView, cameraViewIds } from '../../src/content/lookup.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import { createDirector } from '../../src/presentation/camera/director.ts';
import { spring } from '../../src/presentation/camera/rig.ts';
import { views } from '../../src/presentation/camera/view.ts';
import { launch, plainArena, practice, put } from '../simulation/practice.ts';

const arena = plainArena();

/** Practice, with Ann near the right-hand goal or at another `x`, and a camera watching. */
function watching(view: string, { people = ['ann'], x = 7 } = {}) {
  const game = practice({ arena });
  put(game, x, 2, 'right');
  const chosen = { view, calm: false };
  const camera = new PerspectiveCamera(50, 16 / 9);
  const director = createDirector({ arena, people: () => people, settings: () => chosen });
  return {
    camera, director, chosen,
    pause: () => director.update(camera, game.match.state, game.match.state, 1, 0),
    wait(seconds: number) {
      for (let i = 0; i < seconds * 60; i++) director.update(camera, game.match.state, game.match.state, 1, 1 / 60);
    },
  };
}

function expectToday(camera: PerspectiveCamera) {
  const today = new PerspectiveCamera(50, camera.aspect);
  aimArenaCamera(today, arena);
  expect(camera.position.distanceTo(today.position)).toBeLessThan(1e-9);
  expect(camera.quaternion.angleTo(today.quaternion)).toBeLessThan(1e-6);
  expect(camera.fov).toBeCloseTo(today.fov, 9);
}

it('has a file and an entry in camera.json for every view', () => {
  expect(Object.keys(views).sort()).toEqual(cameraViewIds().sort());
  expect(cameraViewIds()).toContain(cfg('camera.default'));
  expect(() => cameraView('nope')).toThrow('Unknown camera view "nope"');
});

describe('the whole pitch', () => {
  it('is what the arena file says, however wide the screen is', () => {
    const { camera, wait } = watching('whole');
    for (const aspect of [21 / 9, 16 / 9, 1]) {
      camera.aspect = aspect;
      wait(0.5);
      expectToday(camera);
    }
  });

  it('is where a calmer picture goes at once, and stays', () => {
    const { camera, chosen, wait } = watching('close');
    wait(3);
    expect(camera.position.z).toBeLessThan(arena.camera.distance - 5);
    chosen.calm = true;
    wait(1 / 60);
    expectToday(camera);
    wait(1);
    expectToday(camera);
  });

  it('is slid to, and then kept exactly, after another view', () => {
    const { camera, chosen, wait } = watching('close');
    wait(3);
    chosen.view = 'whole';
    wait(1 / 60);
    expect(camera.position.z).toBeLessThan(arena.camera.distance - 5);
    wait(8);
    expectToday(camera);
  });
});

it('stays where it is while the match is paused', () => {
  const { camera, pause, wait } = watching('follow');
  wait(0.5);
  const before = camera.position.clone();
  pause();
  expect(camera.position.distanceTo(before)).toBeLessThan(1e-9);
});

it('watches the ball when nobody is playing', () => {
  const { camera, wait } = watching('follow', { people: [] });
  wait(2);
  expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
  expect(camera.position.z).toBeLessThan(arena.camera.distance - 3);
});

it('is nearer in Close than in Follow, and says so to whoever shakes it', () => {
  const [follow, close] = ['follow', 'close'].map((view) => {
    const watched = watching(view);
    watched.wait(4);
    return watched.director.near;
  });
  expect(follow).toBeLessThan(0.9);
  expect(close).toBeLessThan(follow ?? 0);
});

it('looks round with the stick, and springs back', () => {
  const { camera, director, wait } = watching('follow', { x: 1 });
  wait(4);
  const from = camera.position.x;
  director.lookAround({ x: -1, z: 0 });
  wait(3);
  expect(camera.position.x).toBeLessThan(from - 1);
  director.lookAround({ x: 0, z: 0 });
  wait(4);
  expect(camera.position.x).toBeCloseTo(from, 1);
});

it.each([['follow', 1280, 720], ['close', 1280, 720], ['follow', 1920, 160], ['close', 1920, 160]] as const)('goes along with a hard shot into a corner without a jolt, in %s in a window of %i by %i', (view, width, height) => {
  const game = practice({ arena });
  launch(game, { x: -8, y: 0.3, z: 3 }, { x: 0, y: 0, z: 0 });
  const camera = new PerspectiveCamera(50, width / height);
  const director = createDirector({ arena, people: () => ['ann'], settings: () => ({ view, calm: false }) });
  const watch = () => {
    const before = structuredClone(game.match.state);
    game.play(1 / 60);
    director.update(camera, before, game.match.state, 1, 1 / 60);
    camera.updateMatrixWorld();
    return camera.position.clone();
  };
  for (let i = 0; i < 240; i++) watch();
  launch(game, { x: -8, y: 0.3, z: 3 }, { x: 24, y: 7, z: -9 });
  const places = Array.from({ length: 90 }, () => {
    const at = watch();
    const seen = new Vector3(game.ball.position.x, game.ball.position.y, game.ball.position.z).project(camera);
    expect(Math.max(Math.abs(seen.x), Math.abs(seen.y))).toBeLessThan(1);
    return at;
  });
  const speeds = places.slice(1).map((at, i) => at.clone().sub(places[i] ?? at).multiplyScalar(60));
  expect(Math.max(...speeds.slice(1).map((speed, i) => speed.distanceTo(speeds[i] ?? speed)))).toBeLessThan(4);
  // Seen from so far away, nothing would be worth looking at.
  expect(director.near).toBeLessThan(1.5);
});

describe('spring()', () => {
  it('comes to the same place in one big step as in many small ones', () => {
    const many = Array.from({ length: 10 }).reduce<[number, number]>(([at, speed], _, i) => spring(at, speed, 5 + i * 0.3, 5.3 + i * 0.3, 0.6, 0.01), [1, 2]);
    const one = spring(1, 2, 5, 8, 0.6, 0.1);
    expect(one[0]).toBeCloseTo(many[0], 9);
    expect(one[1]).toBeCloseTo(many[1], 9);
  });

  it('never goes past what is wanted, however slow the picture', () => {
    for (const seconds of [0.005, 0.02, 0.1, 1]) {
      let [at, speed] = [0, 0];
      for (let time = 0; time < 3; time += seconds) {
        [at, speed] = spring(at, speed, 1, 1, 0.5, seconds);
        expect(at).toBeLessThanOrEqual(1 + 1e-12);
      }
      expect(at).toBeGreaterThan(0.99);
    }
  });
});
