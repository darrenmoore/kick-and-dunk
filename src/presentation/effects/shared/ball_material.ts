import { BackSide, DataTexture, MeshBasicMaterial, MeshToonMaterial, NearestFilter, RedFormat, type Texture } from 'three';

/** A picture wrapped round a ball, shaded in the same bands as everything else. */
export function ballMaterial(map: Texture): MeshToonMaterial {
  const bands = new DataTexture(new Uint8Array([110, 110, 185, 255, 255]), 5, 1, RedFormat);
  bands.minFilter = bands.magFilter = NearestFilter;
  bands.needsUpdate = true;
  return new MeshToonMaterial({ map, gradientMap: bands });
}

export const ballLine = () => new MeshBasicMaterial({ color: '#1a1230', side: BackSide });
