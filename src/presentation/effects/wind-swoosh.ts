import { Color, DoubleSide, Group, MathUtils, Mesh, RingGeometry, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { behindBall } from './shared/behind_ball.ts';
import { vivid } from './shared/sparks.ts';

/** Each one: how high, how far out next to the size, and how much later. */
const ARCS = [{ up: 0.12, out: 1, late: 0 }, { up: 0.4, out: 0.8, late: 0.05 }, { up: 0.75, out: 0.62, late: 0.1 }];
/** How much of a circle each one goes round. */
const ROUND = 4.4;

/** Lines of wind that whip round whoever has just been left standing, from where she came to where she went, along +X. */
const windSwoosh: Effect = {
  label: 'Swoosh of wind',
  seconds: () => cfg('excitement.effects.swoosh.seconds'),
  shownAt: 'ball',
  closeUp: 1.6,
  build({ random, quality }) {
    const arcs = ARCS.slice(0, quality === 'low' ? 2 : 3).map((arc) => {
      const uniforms = { head: { value: 0 }, cover: { value: 0 }, ink: { value: new Color() } };
      const mesh = behindBall(new Mesh(new RingGeometry(0.72, 1, 64, 1, 0, ROUND).rotateX(-Math.PI / 2), new ShaderMaterial({
        uniforms, side: DoubleSide,
        vertexShader: `
          varying vec2 at;
          void main() {
            float angle = atan(-position.z, position.x);
            if (angle < -0.001) angle += 6.28319;
            at = vec2(angle / ${ROUND.toFixed(2)}, (length(position.xz) - 0.72) / 0.28);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform float head, cover;
          uniform vec3 ink;
          varying vec2 at;
          void main() {
            float behind = head - at.x;
            // Thick at the front, and drawn out to nothing.
            float tail = (1.0 - smoothstep(0.0, 0.8, behind)) * step(0.0, behind);
            float wide = abs(at.y - 0.5) * 2.0;
            float thick = tail * smoothstep(0.0, 0.05, behind);
            float solid = 1.0 - smoothstep(thick - 0.12, thick, wide);
            float core = 1.0 - smoothstep(thick * 0.3, thick * 0.55, wide);
            gl_FragColor = vec4(mix(ink, vec3(1.0), core * 0.75), solid * cover * min(1.0, tail * 2.0));
            #include <colorspace_fragment>
          }`,
      })));
      mesh.position.y = arc.up;
      return { ...arc, mesh, uniforms };
    });
    let power = 1;
    return {
      object: new Group().add(...arcs.map(({ mesh }) => mesh)),
      start({ color, strength }) {
        power = MathUtils.lerp(0.75, 1.15, strength);
        const side = random() < 0.5 ? -1 : 1;
        for (const { mesh, uniforms } of arcs) {
          uniforms.ink.value.copy(vivid(color));
          mesh.rotation.y = Math.PI * 0.75 * side + (random() - 0.5) * 0.4;
          mesh.scale.z = side;
        }
      },
      draw(age) {
        const { seconds, size } = cfg('excitement.effects.swoosh');
        for (const { mesh, uniforms, out, late } of arcs) {
          const share = MathUtils.clamp((age - late) / (seconds - ARCS.length * 0.05), 0, 1);
          uniforms.head.value = (1 - (1 - share) ** 1.8) * 1.75 + 0.15;
          uniforms.cover.value = 0.9 * (1 - share ** 4);
          const wide = size * power * out * (0.75 + 0.35 * share);
          mesh.scale.set(wide, 1, Math.sign(mesh.scale.z) * wide);
        }
      },
    };
  },
};
export default windSwoosh;
