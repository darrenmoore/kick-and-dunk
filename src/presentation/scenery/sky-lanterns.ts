import {
  Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry,
  ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt, sides } from './shared/backdrop.ts';
import { ORDER, repeatable } from './shared/build.ts';

/** Higher than any screen shows, so they are gone before they start again. */
const CEILING = 7;
/** A second goal soon after the first sends up others, or the first ones would jump back down. */
const FLIGHTS = 3;
/** At a goal the first leave from beside it, and the others follow in a wave across the river. In seconds. */
const SWEEP = 2.2;
const RAGGED = 0.8;
/** Bigger and faster, so that they are above the confetti before it has spread. */
const LEADERS = 20;
/** The finest buildings stand this far to the left and right, so fewer rise there. */
const LANDMARKS = [6.2, 8.8] as const;
const LONG_AGO = 1000;
/** How far its light reaches, in lanterns. Every dot of it is blended, so further is slower. */
const REACH = '1.55';
/** How far behind the fence the water ends. */
const WATER_ENDS = 4.2;

/** Paper lanterns that float up behind the pitch all the time, and a sky full of them at a goal. Each shows in the water. */
export default definePiece({
  label: 'Floating lanterns',
  settings: {
    paper: { kind: 'color', label: 'Paper', default: '#ff7a1a' },
    flame: { kind: 'color', label: 'Light inside', default: '#ffe27a' },
    count: { kind: 'number', label: 'How many', default: 44, min: 0, max: 100, step: 1 },
    party: { kind: 'number', label: 'How many at a goal', default: 220, min: 0, max: 400, step: 10 },
    speed: { kind: 'number', label: 'Speed', default: 0.16, min: 0.02, max: 1, step: 0.02 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(77);
    const low = quality === 'low';
    const fence = farSide(arena);
    const side = Math.max(...sides(arena).map(({ x }) => x));
    /** Where it starts, and its size. Those of a goal are for the right one, and are turned round for the left. */
    const from: number[] = [];
    /** Speed, a number to differ by, its flight (0 for those always there), and how long it waits. */
    const how: number[] = [];
    /** Whether it is the one in the water, and whether it has the colour of the goal. */
    const kinds: number[] = [];
    function add(x: number, z: number, size: number, speed: number, flight: number, wait: number, luck = random(0, 1), tinted = 0) {
      for (const mirror of low ? [0] : [0, 1]) {
        from.push(x, random(0.1, 0.5), z, size);
        how.push(speed, luck, flight, wait);
        kinds.push(mirror, tinted);
      }
    }
    const many = low ? 0.5 : 1;
    const calm = Math.round(settings.count * many);
    for (let i = 0; i < calm; i++) {
      const near = random(0, 1) ** 2;
      const z = fence - 3.9 + near * 3.2;
      // Spread evenly, then shaken, so that there is never a gap or a heap.
      const x = ((i + random(0.1, 0.9)) / calm * 2 - 1) * halfWidthAt(arena, z) * 0.72;
      add(x, z, 0.17 + near * 0.16 + random(0, 0.05), settings.speed * random(0.8, 1.2), 0, 0, (i * 0.618) % 1);
    }
    const party = Math.round(settings.party * many);
    for (let flight = 1; flight <= FLIGHTS; flight++) {
      for (let i = 0; i < party; i++) {
        const tinted = i % 5 === 2 ? 1 : 0;
        if (i < LEADERS) {
          const x = side - 7 + ((i * 7) % LEADERS) / LEADERS * 8.2 + random(-0.2, 0.2);
          add(x, fence - random(0.5, 2.6), random(0.3, 0.46), random(1.5, 3), flight, (i / LEADERS) * 0.7, random(0, 1), tinted);
          continue;
        }
        const beside = i % 6 === 0;
        const near = random(0, 1);
        const z = beside ? random(fence, 1) : fence - 3.8 + near * 3.3;
        const reach = halfWidthAt(arena, z) * 0.74;
        let x = beside ? (i % 12 ? 1 : -1) * random(side + 0.5, side + 2.6) : random(-1, 1) * reach;
        if (!beside && Math.abs(x) > LANDMARKS[0] && Math.abs(x) < LANDMARKS[1] && random(0, 1) < 0.5) x = random(-1, 1) * LANDMARKS[0];
        const wait = 0.2 + (Math.max(0, side - x) / (side * 2)) * SWEEP + random(0, RAGGED);
        add(x, z, random(0.19, 0.29) + near ** 3 * 0.24, random(0.55, 1.5), flight, wait, random(0, 1), tinted);
      }
    }

    const shape = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(2, 2);
    shape.index = quad.index;
    shape.setAttribute('position', quad.getAttribute('position'));
    shape.setAttribute('from', new InstancedBufferAttribute(new Float32Array(from), 4));
    shape.setAttribute('how', new InstancedBufferAttribute(new Float32Array(how), 4));
    shape.setAttribute('kind', new InstancedBufferAttribute(new Float32Array(kinds), 2));
    shape.instanceCount = kinds.length / 2;

    const since = new Vector4(0, LONG_AGO, LONG_AGO, LONG_AGO);
    /** Which goal each flight was for: 1 is the right one. */
    const ends = new Vector3(1, 1, 1);
    const time = { value: 0 };
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false,
      // Paper covers and light only adds, both in one draw.
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: {
        time, since: { value: since }, ends: { value: ends },
        left: { value: new Color(arena.colors.left) },
        right: { value: new Color(arena.colors.right) },
        paper: { value: new Color(settings.paper) },
        flame: { value: new Color(settings.flame) },
        shore: { value: new Vector2(side + 0.3, fence - 0.3) },
      },
      vertexShader: `
        attribute vec4 from, how;
        attribute vec2 kind;
        uniform vec4 since;
        uniform vec3 ends, paper, flame, left, right;
        uniform float time;
        varying vec2 at;
        varying vec3 water, look, cloth, light;
        void main() {
          at = position.xy;
          float luck = how.y;
          int flight = int(how.z + 0.5);
          float up, shown;
          float end = 1.0;
          if (flight == 0) {
            up = fract(time * how.x / ${CEILING.toFixed(1)} + luck) * ${CEILING.toFixed(1)};
            shown = smoothstep(0.0, 0.5, up);
          } else {
            float gone = (flight == 1 ? since.y : flight == 2 ? since.z : since.w) - how.w;
            end = flight == 1 ? ends.x : flight == 2 ? ends.y : ends.z;
            // A quick start, then they take their time.
            up = max(gone, 0.0) * how.x * (0.62 + 0.5 * exp(-max(gone, 0.0)));
            // Small at first, or they would hide the far bank as one bright heap.
            shown = step(0.0, gone) * (0.35 + 0.65 * smoothstep(0.0, 1.4, up)) * smoothstep(0.0, 0.2, gone) * step(up, ${(CEILING + 2).toFixed(1)});
          }
          float turn = time * (0.5 + luck * 0.5) + luck * 40.0;
          vec3 middle = from.xyz * vec3(end, 1.0, 1.0) + vec3(sin(turn) * 0.16 + sin(luck * 90.0) * up * 0.1, up, 0.0);
          float lean = sin(turn + 1.3) * 0.12;
          vec2 corner = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * position.xy * from.w * ${REACH} * shown;
          vec4 seen = viewMatrix * vec4(middle, 1.0) + vec4(corner, 0.0, 0.0);
          water = vec3(0.0);
          look = vec3(luck, kind.x, flight == 0 ? 0.62 : 0.4);
          vec3 goal = end > 0.0 ? right : left;
          cloth = mix(paper, goal, kind.y);
          light = mix(flame, mix(goal, vec3(1.0), 0.72), kind.y);
          if (kind.x > 0.5) {
            // Put on the water where the eye would see it after the light has bounced.
            vec3 under = vec3(middle.x + corner.x * 0.85, -middle.y * 0.62 + corner.y * 1.5, middle.z);
            vec3 ray = under - cameraPosition;
            water = cameraPosition + ray * ((0.05 - cameraPosition.y) / min(ray.y, -0.01));
            seen = viewMatrix * vec4(water, 1.0);
          }
          gl_Position = projectionMatrix * seen;
          if (shown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec2 shore;
        uniform float time;
        varying vec2 at;
        varying vec3 water, look, cloth, light;
        void main() {
          vec2 p = at * ${REACH};
          float strength = 1.0;
          if (look.y > 0.5) {
            if (abs(water.x) < shore.x && water.z > shore.y || water.z < shore.y - ${(WATER_ENDS - 0.3).toFixed(1)}) discard;
            p.x += sin(water.z * 16.0 + time * 2.2 + look.x * 9.0) * 0.28;
            strength = 0.42;
          }
          // Wider at the shoulders than at the mouth, with a round top.
          float half_ = mix(0.42, 0.62, smoothstep(-0.72, 0.35, p.y)) * sqrt(clamp((0.8 - p.y) * 3.2, 0.0, 1.0));
          float soft = max(fwidth(p.x) * 1.2, 0.02);
          float body = smoothstep(half_ + soft, half_ - soft, abs(p.x)) * smoothstep(-0.72 - soft, -0.72 + soft, p.y) * step(p.y, 0.78);
          float flicker = 0.93 + 0.07 * sin(time * 7.0 + look.x * 60.0);
          float heat = exp(-1.7 * length((p - vec2(0.0, -0.42)) * vec2(1.15, 0.85)));
          vec3 ink = mix(cloth * (0.72 + 0.28 * look.x), light, clamp(heat * 1.15, 0.0, 1.0)) * flicker;
          ink *= 1.0 - 0.13 * smoothstep(0.75, 1.0, abs(p.x) / max(half_, 0.01));
          ink = mix(ink, cloth * 0.45, smoothstep(-0.6, -0.68, p.y) * 0.8);
          float away = length(p * vec2(1.0, 0.86));
          vec3 halo = cloth * (look.z * exp(-2.3 * away) * smoothstep(${REACH}, 0.7, away)) * flicker;
          vec4 color = vec4(ink * body + halo * (1.0 - body), body) * strength;
          gl_FragColor = color;
          #include <colorspace_fragment>
        }`,
    });
    const object = new Mesh(shape, material);
    object.frustumCulled = false;
    object.renderOrder = ORDER.behindFence - 1;

    let next = 0;
    return {
      object,
      update(seconds) {
        time.value += seconds;
        since.addScalar(seconds);
      },
      onScore(side) {
        since.setComponent(1 + next, 0);
        ends.setComponent(next, side === 'right' ? 1 : -1);
        next = (next + 1) % FLIGHTS;
      },
    };
  },
});
