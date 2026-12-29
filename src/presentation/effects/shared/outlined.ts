import { BackSide, type BufferGeometry, Group, Mesh, ShaderMaterial, Color } from 'three';
import { toon } from '../../scenery/shared/build.ts';

/** The dark line round a shape, pushed out along its own surface, so that it is as thick everywhere on something long and thin. */
const line = (width: number) => new ShaderMaterial({
  side: BackSide,
  uniforms: { width: { value: width }, ink: { value: new Color('#1a1230') } },
  vertexShader: `
    uniform float width;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      at.xyz += normalize(normalMatrix * normal) * width;
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `
    uniform vec3 ink;
    void main() {
      gl_FragColor = vec4(ink, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** A shape with colours of its own, shaded in bands and with a line round it, like the players. Two draws. */
export function outlined(geometry: BufferGeometry, width = 0.012, shadows = true): Group {
  const shape = new Mesh(geometry, toon());
  shape.castShadow = shadows;
  return new Group().add(shape, new Mesh(geometry, line(width)));
}
