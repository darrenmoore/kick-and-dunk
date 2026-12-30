import {
  CanvasTexture, CircleGeometry, type Color, CylinderGeometry, Group, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, RepeatWrapping, type Scene, SRGBColorSpace, TorusGeometry,
} from 'three';
import { type Arena, parseArena } from '../content/arena.ts';
import { loadContent } from '../content/client.ts';
import { cfg } from '../content/config.ts';
import { aimArenaCamera } from './arena/camera.ts';
import { type ArenaModel, createArenaModel } from './arena/model.ts';
import { addLights } from './lighting.ts';
import { createViewport } from './viewport.ts';

export type View = 'close' | 'game';

export interface Stand {
  scene: Scene;
  /** Dragging turns whatever is in here. */
  turntable: Group;
  /** The rim of the little pitch it stands on. */
  setEdge(color: Color | string): void;
  /** How much room the close-up needs. 1 fits a player. */
  setSize(size: number): void;
  /** Done once the pitch is there, or has failed to load. */
  setView(view: View): Promise<void>;
  readonly view: View;
  /** The real pitch, once it has loaded for the game view. */
  readonly arena: Arena | undefined;
  /** 1 is one press closer, -1 one press further away. */
  zoom(steps: number): void;
  /** Turns it that way by itself, in radians, until somebody drags it. 0 faces the camera. */
  turnTo(angle: number): void;
  /** Stops drawing and frees everything of its own. What was put on the turntable is the caller's. */
  dispose(): void;
}

// The close-up camera. The match camera comes from the arena.
const CLOSE = {
  fieldOfView: 30, nearest: 2.4, start: 4.9, furthest: 7, faceHeight: 1.05, bodyHeight: 0.66,
  // Together these keep a tall player's head in the picture at the top of a dunk, and still show the height.
  followJump: 0.8, backOff: 1.5,
};
const START_TURN = 0.4;
const TURN_PER_PIXEL = 0.01;
const TURN_PER_KEY = 0.25;
const TURN_EASE_PER_SECOND = 7;
const ZOOM_PER_STEP = 0.5;
const ZOOM_PER_WHEEL = 0.002;
const ZOOM_EASE_PER_SECOND = 10;

const DISC = { radius: 1.05, depth: 0.16 };
const FIELD_SIZE = 80;
const STRIPE_WIDTH = 2;

/** Mown grass, `pairs` light and dark stripes across. */
function grass(pairs: number): MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 1;
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = '#5fa53f';
    pen.fillRect(0, 0, 32, 1);
    pen.fillStyle = '#4f9136';
    pen.fillRect(32, 0, 32, 1);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.repeat.x = pairs;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 1 });
}

/**
 * Shows one thing close up on a little round pitch, or in the middle of the real one as the match sees it.
 * `onFrame` draws it and returns how far off the ground it is, in metres, for the camera to follow.
 */
export function createStand(
  container: HTMLElement,
  { label, onFrame }: { label: string; onFrame(seconds: number): number },
): Stand {
  const viewport = createViewport(container, drawFrame);
  const { scene, camera, canvas } = viewport;
  const setLight = addLights(scene);

  const turntable = new Group();
  turntable.rotation.y = START_TURN;
  scene.add(turntable);

  const { radius, depth } = DISC;
  const disc = new Group();
  const soil = new Mesh(new CylinderGeometry(radius, radius * 0.94, depth, 64), new MeshStandardMaterial({ color: '#2b2f4d' }));
  soil.position.y = -depth / 2 - 0.005;
  const lawn = new Mesh(new CircleGeometry(radius, 64), grass(2));
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  const edge = new Mesh(new TorusGeometry(radius, 0.025, 10, 96), new MeshBasicMaterial());
  edge.rotation.x = Math.PI / 2;
  disc.add(soil, lawn, edge);

  const field = new Mesh(new PlaneGeometry(FIELD_SIZE, FIELD_SIZE), grass(FIELD_SIZE / STRIPE_WIDTH / 2));
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  scene.add(disc, field);

  let view: View = 'close';
  /** The real pitch, once it has loaded. Until then the game view is plain grass. */
  let ground: { arena: Arena; model: ArenaModel } | undefined;
  let loading: Promise<void> | undefined;
  let distance = CLOSE.start;
  let wantedDistance = CLOSE.start;
  let size = 1;
  let wantedTurn: number | undefined;
  let gone = false;

  function drawFrame(seconds: number) {
    const lift = onFrame(seconds);
    if (wantedTurn !== undefined) turntable.rotation.y = MathUtils.lerp(turntable.rotation.y, wantedTurn, 1 - Math.exp(-TURN_EASE_PER_SECOND * seconds));
    distance = MathUtils.lerp(distance, wantedDistance, 1 - Math.exp(-ZOOM_EASE_PER_SECOND * seconds));
    if (view === 'game') ground?.model.update(seconds);
    aim(lift);
  }

  function aim(lift: number) {
    disc.visible = view === 'close';
    field.visible = view === 'game' && !ground;
    if (view === 'game' && ground) {
      aimArenaCamera(camera, ground.arena);
    } else {
      // Moving closer also moves up to the face, which is what she wants a closer look at.
      const near = MathUtils.inverseLerp(CLOSE.start, CLOSE.nearest, distance);
      const target =
        MathUtils.lerp(CLOSE.bodyHeight, CLOSE.faceHeight, MathUtils.clamp(near, 0, 1)) * size + lift * CLOSE.followJump;
      camera.fov = CLOSE.fieldOfView;
      camera.position.set(0, target + distance * size * 0.16, distance * size + lift * CLOSE.backOff);
      camera.lookAt(0, target, 0);
    }
    camera.updateProjectionMatrix();
  }

  async function loadGround() {
    try {
      const arena = parseArena(await loadContent('arenas', cfg('arenas.default')));
      if (gone) return;
      ground = { arena, model: createArenaModel(arena) };
      scene.add(ground.model.object);
      showView();
    } catch (error) {
      console.warn('The arena would not load, so the game view is plain grass:', error);
      loading = undefined;
    }
  }

  async function setView(next: View) {
    view = next;
    showView();
    if (view === 'game') await (loading ??= loadGround());
  }

  function showView() {
    if (ground) ground.model.object.visible = view === 'game';
    setLight(view === 'game' && ground ? ground.arena.light : cfg('game.light'));
  }

  function moveCloser(metres: number) {
    if (view === 'game') return;
    wantedDistance = MathUtils.clamp(wantedDistance - metres, CLOSE.nearest, CLOSE.furthest);
  }

  let dragX = 0;
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    dragX = event.clientX;
    wantedTurn = undefined;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    turntable.rotation.y += (event.clientX - dragX) * TURN_PER_PIXEL;
    dragX = event.clientX;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    moveCloser(-event.deltaY * ZOOM_PER_WHEEL);
  }, { passive: false });

  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.ariaLabel = `${label}. Left and right arrows turn, up and down arrows zoom.`;
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') wantedTurn = undefined;
    if (event.key === 'ArrowLeft') turntable.rotation.y -= TURN_PER_KEY;
    else if (event.key === 'ArrowRight') turntable.rotation.y += TURN_PER_KEY;
    else if (event.key === 'ArrowUp') moveCloser(ZOOM_PER_STEP);
    else if (event.key === 'ArrowDown') moveCloser(-ZOOM_PER_STEP);
    else return;
    event.preventDefault();
  });

  return {
    scene,
    turntable,
    setEdge: (color) => edge.material.color.set(color),
    setSize: (next) => (size = next),
    setView,
    get view() { return view; },
    get arena() { return ground?.arena; },
    zoom: (steps) => moveCloser(steps * ZOOM_PER_STEP),
    turnTo: (angle) => (wantedTurn = angle),
    dispose() {
      gone = true;
      ground?.model.dispose();
      for (const { geometry, material } of [soil, lawn, edge, field]) {
        geometry.dispose();
        if (material instanceof MeshStandardMaterial) material.map?.dispose();
        material.dispose();
      }
      viewport.dispose();
    },
  };
}
