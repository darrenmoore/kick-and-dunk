import { Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, sides } from './shared/backdrop.ts';
import { drawn, mix, moving, repeatable } from './shared/build.ts';

/** Seconds until the last fan opens. */
const SWEEP = 1.1;
/** How long each fan stays. The match's own confetti hides them for the first three seconds or so. */
const OPEN = 5.8;
const FANS = 9;
/** Feathers in the back row of a fan and in the front one. */
const PLUMES = [11, 8] as const;
const RIBBONS = 64;
const RIBBON_WAIT = 2.2;
const RIBBON_FLIES = 3;
const ALL = Math.max(SWEEP + OPEN, RIBBON_WAIT + 2.1 + RIBBON_FLIES);

const [WIDE, TALL] = [400, 1024];

/** A carnival plume: a bare stem, long loose hairs and a broad round end. Red says how light it is, green where its second colour goes. */
const plume = () => drawn(WIDE, TALL, (pen) => {
  const random = repeatable(3);
  const middle = WIDE / 2;
  // Hardly there at all, but it keeps the edges from going dark when the picture is made smaller.
  pen.fillStyle = 'rgb(235 0 0 / 0.03)';
  pen.fillRect(0, 0, WIDE, TALL);
  const at = (t: number) => TALL - 8 - t * (TALL - 60);
  /** Half as wide as it is at `t`, from 0 where it is held to 1 at its end. */
  const half = (t: number) => (t < 0.24 ? 0 : 168 * Math.min(1, (t - 0.24) / 0.5) ** 0.7 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.76) / 0.24) ** 2)));
  pen.lineCap = 'round';
  for (const [share, dark, light] of [[1, 150, 190], [0.84, 205, 235], [0.5, 232, 255]] as const) {
    for (let i = 0; i < 150; i++) {
      const t = 0.24 + ((i + random(0, 1)) / 150) * 0.76;
      const out = half(t) * share;
      for (const way of [-1, 1]) {
        pen.strokeStyle = `rgb(${Math.round(random(dark, light))} 0 0)`;
        pen.lineWidth = random(9, 15);
        pen.beginPath();
        pen.moveTo(middle, at(t) + 70);
        pen.quadraticCurveTo(middle + way * out * 0.75, at(t) + 45, middle + way * out * random(0.93, 1.1), at(t) + random(-14, 18));
        pen.stroke();
      }
    }
  }
  // A big drop of the second colour, with a light edge.
  const drop = (size: number, ink: string) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.moveTo(middle, 270 + size * 2.1);
    pen.bezierCurveTo(middle - size * 0.5, 270 + size, middle - size, 270 + size * 0.5, middle - size, 270);
    pen.arc(middle, 270, size, Math.PI, 0);
    pen.bezierCurveTo(middle + size, 270 + size * 0.5, middle + size * 0.5, 270 + size, middle, 270 + size * 2.1);
    pen.fill();
  };
  drop(104, 'rgb(255 0 0)');
  drop(84, 'rgb(255 255 0)');
  pen.strokeStyle = 'rgb(255 0 0)';
  pen.lineWidth = 15;
  pen.beginPath();
  pen.moveTo(middle, TALL);
  pen.lineTo(middle, 440);
  pen.stroke();
});

/** The colour of the back row and of the front one. Each has a drop of the other on it. */
const INKS = [['#ff1f7e', '#ffc42e'], ['#ff6a14', '#ffd84a'], ['#0fb5a6', '#ffe04a'], ['#8a34e0', '#ff62b4'], ['#ffb814', '#ff3f5e'], ['#1f80f0', '#3fe0c0']] as const;
const PAPERS = ['#ff2f86', '#ffcb22', '#17c4ba', '#ff7a1a', '#8a3ae0', '#ffffff', '#38c85a'] as const;

/**
 * Nothing to see until somebody scores. Then big fans of carnival feathers sweep open behind the fence, one after the other from
 * that goal, and paper ribbons curl up into the sky.
 */
export default definePiece({
  label: 'Carnival feathers at a goal',
  settings: {
    long: { kind: 'number', label: 'How long the feathers are', default: 1.75, min: 1, max: 5, step: 0.05 },
    back: { kind: 'number', label: 'How far behind the fence', default: 1.75, min: 0.3, max: 4, step: 0.05 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(47);
    const fence = farSide(arena);
    const side = Math.max(...sides(arena).map(({ x }) => x));
    const { long } = settings;
    const since = { value: ALL };
    const way = { value: 1 };

    interface Plume { at: Vector3; angle: number; long: number; ink: Color; second: Color; wait: number }
    const plumes: Plume[] = [];
    for (let fan = 0; fan < FANS; fan++) {
      const x = (fan / (FANS - 1) - 0.5) * 2 * (side + 0.6);
      const inks = INKS[fan % INKS.length] ?? INKS[0];
      const big = long * (fan % 2 ? 0.86 : 1);
      // The front row first, because it hides much of the other.
      for (const row of [1, 0] as const) {
        const many = PLUMES[row];
        for (let i = 0; i < many; i++) {
          const share = i / (many - 1) - 0.5;
          plumes.push({
            at: new Vector3(x, 0.35, fence - settings.back + (row ? 0.12 : 0) + (fan % 2) * 0.1 - Math.abs(share) * 0.08 + i * 0.004),
            angle: -share * 2.9, long: big * (row ? 0.7 : 1) * (1 - Math.abs(share) * 0.16),
            ink: mix(inks[row], row ? '#ffffff' : inks[1], i % 2 ? 0.2 : 0), second: new Color(inks[1 - row]), wait: fan / (FANS - 1),
          });
        }
      }
    }
    const feather = new PlaneGeometry(0.4, 1, 1, 7).translate(0, 0.5, 0);
    const own = (name: string, value: (each: Plume) => number) => feather.setAttribute(name, new InstancedBufferAttribute(Float32Array.from(plumes, value), 1));
    own('angle', (each) => each.angle);
    own('wait', (each) => each.wait);
    for (const [name, part] of [['secondR', 'r'], ['secondG', 'g'], ['secondB', 'b']] as const) own(name, (each) => each.second[part]);
    const cloth = new MeshBasicMaterial({ map: plume(), alphaTest: 0.5, side: DoubleSide });
    const time = moving(cloth, `
      float late = since - ${SWEEP.toFixed(2)} * (way > 0.0 ? 1.0 - wait : wait);
      // Up with a swing, a little too far, then back; and at the end they fold together and sink.
      float t = clamp(late / 0.62, 0.0, 1.0) - 1.0;
      float open = late <= 0.0 ? 0.0 : 1.0 + 2.6 * t * t * t + 1.6 * t * t;
      float shut = 1.0 - smoothstep(${(OPEN - 0.55).toFixed(2)}, ${OPEN.toFixed(2)}, late);
      open = max(0.0, open) * shut;
      float y = position.y;
      float dance = 0.10 * sin(time * 6.2 + wait * 9.0);
      float at = angle * open + dance * open + 0.05 * sin(time * 9.0 + angle * 7.0) * y;
      // The end hangs over, further for the outer ones.
      float bent = at + y * y * (0.24 * angle + dance);
      vec2 up = vec2(-sin(mix(at, bent, y)), cos(mix(at, bent, y)));
      transformed = vec3((up * y * open + vec2(up.y, -up.x) * position.x * (0.35 + 0.65 * open)), position.x * 0.2);
      if (open <= 0.001) transformed = vec3(0.0);
      second = vec3(secondR, secondG, secondB);`, { uniforms: { since, way }, attributes: ['angle', 'wait', 'secondR', 'secondG', 'secondB'] });
    const move = cloth.onBeforeCompile.bind(cloth);
    cloth.onBeforeCompile = (shader, renderer) => {
      move(shader, renderer);
      shader.vertexShader = `varying vec3 second;\n${shader.vertexShader}`;
      shader.fragmentShader = `varying vec3 second;\n${shader.fragmentShader}`
        .replace('#include <map_fragment>', 'vec4 paint = texture2D(map, vMapUv);\ndiffuseColor.a *= paint.a;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= paint.r * mix(vColor.rgb, second, paint.g);');
    };
    const feathers = new InstancedMesh(feather, cloth, plumes.length);
    plumes.forEach(({ at, long: tall, ink }, i) => {
      feathers.setMatrixAt(i, new Matrix4().makeScale(tall, tall, 1).setPosition(at));
      feathers.setColorAt(i, ink);
    });

    const many = quality === 'low' ? RIBBONS / 2 : RIBBONS;
    const ribbon = new PlaneGeometry(0.1, 1, 1, 22);
    const each = (name: string, value: (i: number) => number) => ribbon.setAttribute(name, new InstancedBufferAttribute(Float32Array.from({ length: many }, (_, i) => value(i)), 1));
    each('luck', () => random(0, 1));
    each('aside', () => random(-1, 1));
    each('wait', (i) => i / many);
    const paper = new MeshBasicMaterial({ side: DoubleSide, vertexColors: false });
    const clock = moving(paper, `
      // Every bit of a ribbon flies where its front flew a moment before.
      float late = since - ${RIBBON_WAIT.toFixed(2)} - ${SWEEP.toFixed(2)} * (way > 0.0 ? 1.0 - wait : wait) - luck * 0.35 - (0.5 - position.y) * 0.62;
      float gone = clamp(late, 0.0, ${RIBBON_FLIES.toFixed(1)});
      float slow = 1.0 - exp(-gone * 1.9);
      vec3 to = vec3(aside * 1.9 * slow, (3.1 + 1.6 * luck) * slow - 0.62 * gone * gone, -0.5 * slow * luck);
      float curl = gone * 8.0 + luck * 40.0;
      float round = 0.17 * min(1.0, gone * 1.6);
      to += round * vec3(cos(curl), 0.35 * sin(curl), sin(curl));
      transformed = to + vec3(0.0, position.x, 0.0) + vec3(0.25 * position.x, 0.0, 0.0);
      if (gone <= 0.0 || gone >= ${RIBBON_FLIES.toFixed(1)}) transformed = vec3(0.0, -2.0, 0.0);`,
    { uniforms: { since, way }, attributes: ['luck', 'aside', 'wait'] });
    const ribbons = new InstancedMesh(ribbon, paper, many);
    for (let i = 0; i < many; i++) {
      ribbons.setMatrixAt(i, new Matrix4().setPosition((i / (many - 1) - 0.5) * 2 * side, 0.4, fence - 0.35));
      ribbons.setColorAt(i, new Color(PAPERS[i % PAPERS.length] ?? PAPERS[0]));
    }

    const object = new Group();
    for (const mesh of [feathers, ribbons]) {
      mesh.frustumCulled = false;
      // Nothing at all to draw between goals.
      mesh.visible = false;
      object.add(mesh);
    }
    return {
      object,
      update(seconds) {
        since.value = Math.min(ALL, since.value + seconds);
        time.value += seconds;
        clock.value += seconds;
        feathers.visible = ribbons.visible = since.value < ALL;
      },
      onScore(scored) {
        since.value = 0;
        way.value = scored === 'left' ? -1 : 1;
      },
    };
  },
});
