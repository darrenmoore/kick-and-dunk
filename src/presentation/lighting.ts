import { DirectionalLight, HemisphereLight, type Scene } from 'three';
import type { Light } from '../content/arena.ts';
import { cfg } from '../content/config.ts';

/** Sun and sky. `reach` is how far from the middle, in metres, things still cast a shadow. */
export type SetLight = (light: Light, reach?: number) => void;

const REACH = 14;

/** Lights a scene, and returns what changes the light later. */
export function addLights(scene: Scene, light: Light = cfg('game.light'), reach = REACH): SetLight {
  const sky = new HemisphereLight();
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sky, sun);

  const set: SetLight = (next, far = REACH) => {
    sky.color.set(next.sky);
    sky.groundColor.set(next.ground);
    sky.intensity = next.skyStrength;
    sun.color.set(next.sun);
    sun.intensity = next.sunStrength;
    // Only the direction matters for the light, but anything behind the sun would cast no shadow.
    const { x, y, z } = next.sunFrom;
    sun.position.set(x, y, z).setLength(far * 2);
    const { camera } = sun.shadow;
    camera.left = camera.bottom = -far;
    camera.right = camera.top = far;
    camera.far = far * 4;
    camera.updateProjectionMatrix();
  };
  set(light, reach);
  return set;
}
