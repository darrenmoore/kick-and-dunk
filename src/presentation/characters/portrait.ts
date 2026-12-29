import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { clips } from '../animation/clips.ts';
import { addLights } from '../lighting.ts';
import { createCharacterModel } from './model.ts';

const TURN = 0.45;

/** Draws small head and shoulders pictures, one at a time, on a see-through background. `dispose` it: a browser allows only a few such canvases. */
export function createPortraits(pixels = 144): { draw(character: Character): string; dispose(): void } {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(pixels, pixels);
  const scene = new Scene();
  addLights(scene);
  const camera = new PerspectiveCamera(24, 1, 0.1, 10);

  function draw(character: Character): string {
    const model = createCharacterModel(character);
    model.setPose(clips.idle.pose(0));
    model.root.rotation.y = TURN;
    scene.add(model.root);

    const { neck, headRadius } = cfg('characters.proportions');
    const { height, headSize } = character.body;
    const head = headRadius * headSize * height;
    camera.position.set(0, neck * height + head * 0.8, head * 8.5);
    camera.lookAt(0, neck * height + head * 0.5, 0);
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
