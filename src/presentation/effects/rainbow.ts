import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';

/** Seconds it takes to come and to go. */
const COMES = 2.6, GOES = 2;

/** A rainbow that grows from left to right and stays a good while. 0,0,0 is the middle of its circle. */
const rainbow: Effect = {
  label: 'Rainbow',
  seconds: () => cfg('effects.rainbow.seconds'),
  shownAt: 'goal',
  closeUp: 4,
  build() {
    const uniforms = { grown: { value: 0 }, brightness: { value: 0 } };
    const object = new Mesh(new PlaneGeometry(2, 1).translate(0, 0.5, 0), new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `
        varying vec2 at;
        void main() {
          at = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float grown, brightness;
        varying vec2 at;
        void main() {
          // From red on the outside to violet on the inside.
          float band = (length(at) - 0.8) / 0.19;
          float hue = (1.0 - band) * 0.8;
          vec3 ink = clamp(abs(fract(hue + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
          float edge = smoothstep(0.0, 0.22, band) * smoothstep(1.0, 0.78, band);
          float along = 1.0 - atan(at.y, at.x) / 3.14159;
          float there = smoothstep(along - 0.12, along, grown * 1.12) * smoothstep(0.0, 0.3, at.y);
          gl_FragColor = vec4(ink, edge * there * brightness);
          #include <colorspace_fragment>
        }`,
    }));
    return {
      object,
      start() {},
      draw(age) {
        const { seconds, size, brightness } = cfg('effects.rainbow');
        object.scale.setScalar(size);
        uniforms.grown.value = Math.min(1, age / COMES);
        uniforms.brightness.value = brightness * Math.max(0, Math.min(1, (seconds - age) / GOES));
      },
    };
  },
};
export default rainbow;
