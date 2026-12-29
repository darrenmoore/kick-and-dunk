import type { Object3D } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Arena } from '../../src/content/arena.ts';
import type { Character } from '../../src/content/character.ts';
import { matchType } from '../../src/content/lookup.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import { disposeAll } from '../../src/presentation/arena/dispose.ts';
import { type ArenaModel, createArenaModel } from '../../src/presentation/arena/model.ts';
import { buildShapeOverlay } from '../../src/presentation/arena/overlay.ts';
import type { Quality } from '../../src/presentation/arena/piece.ts';
import { addLights } from '../../src/presentation/lighting.ts';
import { createViewport } from '../../src/presentation/viewport.ts';
import { createSquad } from './squad.ts';

export interface Stage {
  /** `editing` is for changes that may come many times a second, from a slider. */
  show(arena: Arena, editing: boolean): void;
  setPlayers(characters: readonly Character[]): void;
  score(side: 'left' | 'right'): void;
  lookAround(on: boolean): void;
  showWalls(on: boolean): void;
  setQuality(quality: Quality): void;
}

/** The scenery catches up this long after a slider stops moving. */
const SETTLE_MS = 180;

/** Everything that changes how it looks. The rest only changes how it plays, so needs no rebuilding. */
const looksOf = ({ pitch, walls, goal, hoop, floor, colors, camera, light, scenery, elements }: Arena) =>
  JSON.stringify([pitch, walls.height, goal, hoop, floor.style, floor.colors, colors, camera, light, scenery, elements]);

export function createStage(container: HTMLElement): Stage {
  const { scene, camera, canvas, setQuality } = createViewport(container, drawFrame);
  const setLight = addLights(scene);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enabled = false;
  orbit.enableDamping = true;
  orbit.rotateSpeed = 0.5;
  orbit.minDistance = 3;
  orbit.maxDistance = 70;
  // Never under the ground.
  orbit.maxPolarAngle = 1.54;

  let arena: Arena | undefined;
  let model: ArenaModel | undefined;
  let built = '';
  let changed = -Infinity;
  let quality: Quality = 'high';
  let walls = false;
  let overlay: Object3D | undefined;
  let squad: ReturnType<typeof createSquad> | undefined;

  // Called once a frame at most, however fast a slider is dragged.
  function rebuild(now: Arena) {
    const settled = performance.now() - changed > SETTLE_MS;
    const wanted = `${settled} ${quality} ${walls} ${looksOf(now)}`;
    if (wanted === built) return;
    built = wanted;
    if (model) model.show(now, quality, settled);
    else {
      model = createArenaModel(now, quality);
      scene.add(model.object);
    }
    if (overlay) disposeAll(overlay);
    overlay = walls ? buildShapeOverlay(now) : undefined;
    if (overlay) scene.add(overlay);
    setLight(now.light, Math.hypot(now.pitch.length, now.pitch.width) / 2 + now.goal.depth + 1);
    squad?.placeIn(now);
  }

  function drawFrame(seconds: number) {
    if (!arena) return;
    model?.update(seconds);
    rebuild(arena);
    squad?.update(seconds);
    if (orbit.enabled) orbit.update(seconds);
    else aimArenaCamera(camera, arena);
  }

  canvas.setAttribute('role', 'img');
  canvas.ariaLabel = 'The arena, as it looks in the game';

  return {
    show(next, editing) {
      arena = next;
      changed = editing ? performance.now() : -Infinity;
    },
    setPlayers(characters) {
      squad = createSquad(characters, matchType().playersPerSide);
      scene.add(squad.object);
      if (arena) squad.placeIn(arena);
    },
    score: (side) => model?.onScore(side),
    lookAround(on) {
      orbit.enabled = on;
      orbit.target.set(0, 0, 0);
    },
    showWalls: (on) => void (walls = on),
    setQuality(next) {
      quality = next;
      setQuality(next);
    },
  };
}
