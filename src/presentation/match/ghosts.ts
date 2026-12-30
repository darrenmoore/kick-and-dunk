import { Color, DynamicDrawUsage, Group, InstancedMesh, MathUtils, MeshBasicMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { CharacterModel } from '../characters/model.ts';
import { vivid } from '../effects/shared/sparks.ts';

/** Copies of somebody at once. */
const MOST = 6;

/**
 * Pale copies of somebody, left behind along the way. Each part of the body is drawn once for all the copies. They hide what is behind
 * them in the same copy, so that a body does not shine through its own arm.
 */
export function createGhosts({ root: body, parts: pieces }: Pick<CharacterModel, 'root' | 'parts'>) {
  const material = new MeshBasicMaterial({ transparent: true });
  const object = new Group();
  const black = new Color('#000000');
  const parts = pieces.map(({ on, geometry }) => {
    const copies = new InstancedMesh(geometry, material, MOST);
    copies.instanceMatrix.setUsage(DynamicDrawUsage);
    copies.frustumCulled = false;
    copies.renderOrder = -1;
    for (let i = 0; i < MOST; i++) copies.setColorAt(i, black);
    object.add(copies);
    return { on, copies };
  });
  object.visible = false;
  // Only their depth: behind where they are, or they would lie over whoever leaves them. Some have a lot of hair.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 behind = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.7, 0.0));
      gl_Position.z = behind.z / behind.w * gl_Position.w;`);
    // What each copy has for a colour is how much of it is left. All of them share the real one.
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      if (vColor.r < 0.01) discard;
      diffuseColor.a *= vColor.r;`);
  };
  const places = Array.from({ length: MOST }, () => new Vector3());
  const left = new Array<number>(MOST).fill(0);
  const faded = new Color();
  let next = 0;
  let wait = 0;

  return {
    object,
    /** After the body has been put in its place. `leaves` is whether another one may be left now. */
    draw(leaves: boolean, color: string, seconds: number) {
      const { everySeconds, seconds: length, brightness } = cfg('effects.ghosts');
      wait -= seconds;
      if (leaves && wait <= 0 && seconds > 0) {
        wait = everySeconds;
        body.updateWorldMatrix(true, true);
        for (const { on, copies } of parts) {
          copies.setMatrixAt(next, on.matrixWorld);
          copies.instanceMatrix.needsUpdate = true;
        }
        places[next]?.copy(body.position);
        left[next] = 1;
        next = (next + 1) % MOST;
      }
      const wasThere = object.visible;
      object.visible = left.some((share) => share > 0);
      if (!wasThere && !object.visible) return;
      material.color.copy(vivid(color));
      for (let i = 0; i < MOST; i++) {
        left[i] = Math.max(0, (left[i] ?? 0) - seconds / length);
        // Not before she is out of it.
        const away = MathUtils.smoothstep(places[i]?.distanceTo(body.position) ?? 0, 0.4, 0.95);
        faded.setScalar(brightness * (left[i] ?? 0) * away);
        for (const { copies } of parts) copies.setColorAt(i, faded);
      }
      for (const { copies } of parts) if (copies.instanceColor) copies.instanceColor.needsUpdate = true;
    },
    dispose() {
      material.dispose();
      // The shapes are the body's own.
      for (const { copies } of parts) copies.dispose();
      object.clear();
    },
  };
}
export type Ghosts = ReturnType<typeof createGhosts>;
