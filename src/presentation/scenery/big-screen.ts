import { BoxGeometry, type BufferGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { glow, joined, mix, ORDER, painted, plane } from './shared/build.ts';
import { diorama, EYE, lensOf } from './shared/diorama.ts';

/** A huge screen on a roof in the city. Calm and dark blue during play, with a frame of light in the colour of whoever scored last. */
export default definePiece({
  label: 'Big screen',
  settings: {
    across: { kind: 'number', label: 'Left or right', default: 3.3, min: -12, max: 12, step: 0.05 },
    up: { kind: 'number', label: 'Height, as a share of the horizon', default: 0.62, min: 0, max: 1.6, step: 0.01 },
    wide: { kind: 'number', label: 'How wide', default: 2.7, min: 0.5, max: 6, step: 0.05 },
    tall: { kind: 'number', label: 'How high', default: 1.15, min: 0.3, max: 4, step: 0.05 },
    away: { kind: 'number', label: 'Metres away', default: 330, min: 100, max: 1500, step: 10 },
    first: { kind: 'color', label: 'Before the first goal', default: '#ffb03a' },
    frame: { kind: 'color', label: 'Frame', default: '#1b2750' },
  },
  build({ arena, settings, quality }) {
    const { horizon, zoom } = lensOf(arena);
    // Settings are metres beside the fence.
    const metre = settings.away / zoom;
    const [wide, tall] = [settings.wide * metre, settings.tall * metre];
    const [x, y, z] = [settings.across * metre, EYE + (settings.up - 1) * horizon * metre, -settings.away];
    const edge = wide * 0.022;
    const parts: BufferGeometry[] = [
      painted(new BoxGeometry(wide + edge * 4, tall + edge * 4, 5).translate(0, 0, -3), settings.frame),
      painted(new BoxGeometry(wide + edge * 6, edge * 1.1, 7).translate(0, tall / 2 + edge * 2.4, -3), mix(settings.frame, '#b8ccff', 0.4)),
    ];
    // A dark building underneath, and the legs it stands on.
    for (let i = 0; i <= 6; i++) parts.push(painted(new BoxGeometry(edge * 0.7, tall * 0.5, 3).translate((i / 6 - 0.5) * wide * 0.94, -tall * 0.72, -4), mix(settings.frame, '#8fa6e0', 0.3)));
    const frame = new Mesh(joined(parts), new MeshBasicMaterial({ vertexColors: true }));
    const now = { value: new Color(settings.first) };
    const uniforms = { ink: now, time: { value: 0 }, since: { value: 99 }, size: { value: new Vector2(wide / tall, 1) } };
    const screen = new Mesh(new PlaneGeometry(wide, tall), new ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 at;
        void main() {
          at = uv - 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 ink;
        uniform float time, since;
        uniform vec2 size;
        varying vec2 at;
        float star(vec2 p, float radius) {
          float turn = 6.28318 / 5.0;
          float angle = atan(p.x, p.y);
          angle = mod(angle + turn * 0.5, turn) - turn * 0.5;
          vec2 q = length(p) * vec2(sin(abs(angle)), cos(angle));
          vec2 tip = vec2(0.0, radius), dip = radius * 0.45 * vec2(sin(turn * 0.5), cos(turn * 0.5));
          vec2 e = dip - tip, w = q - tip;
          return (e.x * w.y - e.y * w.x) / length(e);
        }
        void main() {
          vec2 p = at * size;
          float party = 1.0 - smoothstep(7.0, 9.0, since);
          // Broad stripes that slide along, and rings that burst out at a goal.
          float stripes = smoothstep(-0.12, 0.12, sin((p.x + p.y * 0.6) * 9.0 - time * 1.1));
          vec3 color = mix(vec3(0.012, 0.03, 0.16), vec3(0.02, 0.06, 0.26), stripes);
          vec2 inside = size * 0.5 - abs(p);
          float border = 0.05 + 0.004 * sin((p.x + p.y) * 14.0 - time * 2.0);
          color = mix(ink * 1.1, color, smoothstep(border, border + 0.012, min(inside.x, inside.y)));
          float ring = sin(length(p) * 14.0 - since * 7.0);
          color = mix(color, ink * (0.7 + 0.5 * smoothstep(-0.2, 0.2, ring)), party);
          // A ball that bounces along the bottom, and at a goal a star that grows out of the middle.
          float along = mod(time * 0.42, size.x + 0.6) - size.x * 0.5 - 0.3;
          vec2 ball = p - vec2(along, -0.27 + 0.42 * abs(sin(time * 2.1)));
          float r = length(ball);
          float turned = -time * 3.0;
          vec2 b = mat2(cos(turned), -sin(turned), sin(turned), cos(turned)) * ball;
          float seams = min(min(abs(b.x), abs(b.y)), min(abs(length(b - vec2(0.24, 0.0)) - 0.17), abs(length(b + vec2(0.24, 0.0)) - 0.17)));
          vec3 skin = mix(vec3(0.16, 0.05, 0.03), vec3(1.0, 0.5, 0.12), smoothstep(0.004, 0.014, seams));
          color = mix(color, vec3(1.0), smoothstep(0.205, 0.195, r) * (1.0 - party));
          color = mix(color, skin, smoothstep(0.18, 0.17, r) * (1.0 - party));
          float grown = smoothstep(0.0, 0.5, since) * (0.46 + 0.05 * sin(time * 5.0));
          color = mix(color, vec3(1.0, 0.98, 0.86), smoothstep(-0.008, 0.008, -star(p, grown)) * party);
          // Rows of little lamps, seen only from near.
          vec2 dots = fract(at * vec2(${(settings.wide * 34).toFixed(1)}, ${(settings.tall * 34).toFixed(1)})) - 0.5;
          color *= 1.06 - 0.5 * dot(dots, dots);
          color *= smoothstep(0.5, 0.46, abs(at.x)) * smoothstep(0.5, 0.44, abs(at.y)) * 0.35 + 0.75;
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    screen.position.z = 0.4;
    const object = diorama(arena);
    const all = [frame, screen];
    const shine = glow('#ffffff', 0.5);
    if (quality === 'high') {
      const halo = new Mesh(joined([plane(wide * 1.9, tall * 2.5), plane(wide * 1.3, tall * 1.2).translate(0, -tall * 0.9, 0)]), shine);
      halo.renderOrder = ORDER.behindFence - 2;
      all.push(halo as never);
    }
    for (const each of all) {
      each.frustumCulled = false;
      each.position.add({ x, y, z });
      object.add(each);
    }
    const [from, to] = [new Color(settings.first), new Color(settings.first)];
    shine.color.copy(from);
    return {
      object,
      update(seconds) {
        uniforms.time.value += seconds;
        uniforms.since.value += seconds;
        now.value.lerpColors(from, to, Math.min(1, uniforms.since.value / 0.5));
        // Bright at a goal, and only a little glow in between.
        const party = 1 - Math.min(1, Math.max(0, (uniforms.since.value - 7) / 2));
        shine.color.copy(now.value).multiplyScalar(0.3 + 0.7 * party);
      },
      onScore(side) {
        from.copy(now.value);
        to.set(side === 'right' ? arena.colors.left : arena.colors.right);
        uniforms.since.value = 0;
      },
    };
  },
});
