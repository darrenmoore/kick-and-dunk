import { MeshLambertMaterial, type Texture } from 'three';

/** Enough for a floor seen from high above. More made no difference to look at and cost a tenth of every frame. */
const SLANTED_LOOKS = 2;

/**
 * What a floor is painted with. It covers most of the screen, so every little thing it works out for a dot counts:
 * it looks once for a shadow, where Three.js looks five times.
 */
export function groundMaterial(map: Texture): MeshLambertMaterial {
  map.anisotropy = SLANTED_LOOKS;
  const material = new MeshLambertMaterial({ map, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', `
      #include <shadowmap_pars_fragment>
      #define getShadow(shadows, size, strength, bias, radius, at) mix(1.0, texture(shadows, vec3(at.xy, at.z + bias)), strength)`);
  };
  return material;
}
