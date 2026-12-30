import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { clips } from '../animation/clips.ts';
import { addLights } from '../lighting.ts';
import { createCharacterModel } from './model.ts';

/** Which way they stand, what is in the middle of the picture, and how far away it is taken from, in head radii. */
const VIEWS = {
  head: { turn: 0.45, clip: 'idle', middle: 'head', reach: 8.5 },
  /** With room above for the tallest hat. */
  hat: { turn: 0.35, clip: 'idle', middle: 'hat', reach: 10.4 },
  face: { turn: 0.12, clip: 'idle', middle: 'head', reach: 8.6 },
  body: { turn: 0.45, clip: 'idle', middle: 'body', reach: 12.5 },
  back: { turn: 2.6, clip: 'idle', middle: 'body', reach: 14 },
} as const;
export type PortraitView = keyof typeof VIEWS;

/**
 * Draws small head and shoulders pictures, one at a time, on a see-through background. `pixels` is how high they are, and `aspect` how many times as wide.
 * `dispose` it: a browser allows only a few such canvases.
 */
export function createPortraits(pixels = 144, aspect = 1): { draw(character: Character, view?: PortraitView): string; dispose(): void } {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(Math.round(pixels * aspect), pixels);
  const scene = new Scene();
  addLights(scene);
  const camera = new PerspectiveCamera(24, aspect, 0.1, 10);

  function draw(character: Character, view: PortraitView = 'head'): string {
    const { turn, clip, middle, reach } = VIEWS[view];
    const model = createCharacterModel(character);
    model.setPose(clips[clip].pose(0));
    model.root.rotation.y = turn;
    scene.add(model.root);

    const { neck, headRadius } = cfg('characters.proportions');
    const { height, headSize } = character.body;
    const head = headRadius * headSize * height;
    const up = { head: [neck * height + head * 0.8, neck * height + head * 0.5], hat: [neck * height + head * 1.75, neck * height + head * 1.45], body: [neck * height * 0.95, neck * height * 0.83] } as const;
    const [eye, target] = up[middle];
    camera.position.set(0, eye, head * reach);
    camera.lookAt(0, target, 0);
    renderer.render(scene, camera);
    // Must happen before the browser gets a chance to clear the canvas.
    const picture = renderer.domElement.toDataURL();
    model.dispose();
    return picture;
  }
  return {
    draw,
    dispose() {
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
