import { InstancedBufferAttribute } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { NECK, toucan } from './shared/birds.ts';
import { atPlaces, joined, moving, toon } from './shared/build.ts';

const PARTY = 3.6;

/** Sits on the boards, looks about, and hops up and down when somebody scores. At turn 180 it looks to the left. */
export default definePiece({
  label: 'Toucan',
  startsAt: { x: -3, y: 0.56 },
  settings: {
    size: { kind: 'number', label: 'Size', default: 0.72, min: 0.2, max: 4, step: 0.02 },
  },
  build({ arena, places, settings }) {
    const standing = fromFence(arena, places).map((place) => ({ ...place, size: place.size * settings.size }));
    const party = { value: 0 };
    const material = toon();
    const geometry = joined(toucan()).setAttribute('beat', new InstancedBufferAttribute(Float32Array.from(standing, (_, i) => i * 2.1), 1));
    const time = moving(material, `
      // Looks one way for a while, then quickly the other.
      float look = smoothstep(-0.12, 0.12, sin(time * 0.55 + beat)) - 0.5 + 0.35 * smoothstep(0.75, 0.85, sin(time * 1.3 + beat * 3.0));
      float turn = head * (look * 0.8 - 0.25);
      float nod = head * (0.16 * smoothstep(0.86, 1.0, sin(time * 0.9 + beat * 1.7)) + party * 0.4 * sin(time * 13.0 + beat));
      vec3 from = transformed - vec3(0.0, ${NECK.toFixed(2)}, 0.0);
      from.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * from.xz;
      from.xy = mat2(cos(nod), -sin(nod), sin(nod), cos(nod)) * from.xy;
      transformed = mix(transformed, from + vec3(0.0, ${NECK.toFixed(2)}, 0.0), head);
      transformed.y *= 1.0 + 0.015 * sin(time * 2.4 + beat);
      transformed.y += party * 0.42 * abs(sin(time * 6.5 + beat * 2.0));`, { uniforms: { party }, attributes: ['head', 'beat'] });
    const object = atPlaces(geometry, material, standing);
    let left = 0;
    return {
      object,
      update(seconds) {
        time.value += seconds;
        left = Math.max(0, left - seconds);
        party.value += (Math.min(1, left) - party.value) * Math.min(1, seconds * 8);
      },
      onScore: () => void (left = PARTY),
    };
  },
});
