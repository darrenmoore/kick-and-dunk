import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { Random } from '../../../core/random.ts';

/** How the rain is just now. */
export interface StreaksNow {
  age: number;
  /** Metres a second, and how long and wide each drop is drawn. */
  speed: number;
  length: number;
  width: number;
  /** From 0 to 1, how solid they are. */
  cover: number;
}

/**
 * Drops that keep falling through a box `across` wide, `deep` and `high`, standing on 0,0,0. They start again at the top by
 * themselves. The graphics card works out where each one is.
 */
export function createStreaks(count: number, { across, deep, high }: { across: number; deep: number; high: number }, random: Random) {
  const sheet = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry().setIndex(sheet.index).setAttribute('position', sheet.getAttribute('position'));
  geometry.instanceCount = count;
  const drops = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // Where it falls, how far down it begins, and how fast it is next to the others.
    drops.set([(random() - 0.5) * across, random(), (random() - 0.5) * deep, 0.8 + random() * 0.4], i * 4);
  }
  geometry.setAttribute('drop', new InstancedBufferAttribute(drops, 4));
  const uniforms = {
    age: { value: 0 }, speed: { value: 1 }, high: { value: high }, size: { value: [0, 0] }, cover: { value: 0 },
  };
  const object = new Mesh(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float age, speed, high;
      uniform vec2 size;
      attribute vec4 drop;
      varying float along;
      void main() {
        float fallen = fract(drop.y + age * speed * drop.w / high);
        vec3 at = vec3(drop.x, high * (1.0 - fallen), drop.z);
        along = position.y + 0.5;
        // Never into the ground.
        at.y = max(0.0, at.y + position.y * size.y);
        at.x += position.x * size.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      uniform float cover;
      varying float along;
      void main() {
        gl_FragColor = vec4(0.72, 0.86, 1.0, cover * (1.0 - along * 0.75));
        #include <colorspace_fragment>
      }`,
  }));
  object.frustumCulled = false;
  return {
    object,
    draw({ age, speed, length, width, cover }: StreaksNow): void {
      object.visible = cover > 0;
      uniforms.age.value = age;
      uniforms.speed.value = speed;
      uniforms.size.value = [width, length];
      uniforms.cover.value = cover;
    },
  };
}
