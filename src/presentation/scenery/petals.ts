import {
  type BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt } from './shared/backdrop.ts';
import { sinceGust } from './shared/blossom.ts';
import { drawn, joined, mix, moving, repeatable } from './shared/build.ts';

/** How long the whirl lasts, in seconds, and how many more petals there are in it for each one that always falls. */
const WHIRL = 4.6;
const MORE = 11;
/** Arms of the whirl, and how far round the arena each goes, in radians. */
const ARMS = 3;
const ROUND = 7.5;
/** Breaths of wind in each arm. */
const WISPS = 2;
/** Petals that a gust takes along behind the fence, where they cannot hide the ball. */
const IN_GUST = 80;

const petal = () => drawn(64, 64, (pen) => {
  pen.beginPath();
  pen.moveTo(32, 61);
  pen.bezierCurveTo(2, 40, 8, 8, 24, 4);
  pen.lineTo(32, 12);
  pen.lineTo(40, 4);
  pen.bezierCurveTo(56, 8, 62, 40, 32, 61);
  const ink = pen.createLinearGradient(0, 0, 0, 64);
  ink.addColorStop(0, '#ffffff');
  ink.addColorStop(1, '#ff8fbc');
  pen.fillStyle = ink;
  pen.fill();
});

/** Many soft strokes that begin and end anywhere, because a few even ones look like lines painted on the pitch. */
const wind = () => drawn(512, 64, (pen) => {
  const random = repeatable(5);
  for (let i = 0; i < 46; i++) {
    const aside = random(-1, 1) * random(0, 1);
    const long = random(110, 330) * (1 - 0.4 * Math.abs(aside));
    const from = random(0, 512 - long);
    const thick = random(1, 4.5);
    const ink = pen.createLinearGradient(from, 0, from + long, 0);
    ink.addColorStop(0, 'rgb(255 255 255 / 0)');
    ink.addColorStop(random(0.4, 0.7), `rgb(255 255 255 / ${random(0.1, 0.34)})`);
    ink.addColorStop(1, 'rgb(255 255 255 / 0)');
    pen.fillStyle = ink;
    pen.fillRect(from, 32 + aside * 27 - thick, long, thick * 2);
  }
});

/** The way one arm of the wind goes: out of the goal, then round and round, wider and higher. `away` runs from 0 to 1. */
const path = (length: number, width: number) => `
  vec3 blown(float arm, float away, float wide, float high) {
    float angle = arm + away * ${ROUND.toFixed(2)} * from;
    vec3 at = vec3(
      cos(angle) * (0.35 + away * wide) * ${(length * 0.56).toFixed(2)}, 0.5 + away * high,
      sin(angle) * (0.35 + away * wide) * ${(width * 0.6).toFixed(2)} - 0.6);
    return mix(vec3(from * ${(length / 2).toFixed(2)}, 1.0, 0.0), at, smoothstep(0.0, 0.16, away));
  }`;

/** Always falling, a few at a time. When somebody scores, the wind takes hundreds of them round the whole arena. */
export default definePiece({
  label: 'Falling petals',
  settings: {
    many: { kind: 'number', label: 'How many', default: 90, min: 10, max: 250, step: 10 },
    size: { kind: 'number', label: 'Size', default: 0.13, min: 0.05, max: 0.4, step: 0.01 },
    color: { kind: 'color', label: 'Colour', default: '#ffd3e4' },
    second: { kind: 'color', label: 'Second colour', default: '#ff9cc6' },
    wind: { kind: 'number', label: 'Wind', default: 0.5, min: -2, max: 2, step: 0.1 },
  },
  build({ arena, settings, quality }) {
    const { length, width } = arena.pitch;
    /** Both the petals and the streaks follow it. */
    const withPath = (material: MeshBasicMaterial) => {
      const before = material.onBeforeCompile.bind(material);
      material.onBeforeCompile = (shader, renderer) => {
        before(shader, renderer);
        shader.vertexShader = shader.vertexShader.replace('void main() {', `${path(length, width)}\nvoid main() {`);
      };
      // The size of the pitch is written into it, so another size needs another shader.
      const key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => key + path(length, width);
    };
    const random = repeatable(37);
    const always = Math.round(settings.many * (quality === 'low' ? 0.5 : 1));
    const gusting = quality === 'low' ? IN_GUST / 2 : IN_GUST;
    const calm = always + gusting;
    const count = calm + always * MORE;
    const box = { x: length + 8, y: 5, z: width + 5 };

    const geometry = new PlaneGeometry(1, 1);
    const luck = new Float32Array(count);
    const second = new Float32Array(count);
    const extra = new Float32Array(count);
    const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ map: petal(), alphaTest: 0.5, side: DoubleSide }), count);
    mesh.frustumCulled = false;
    const inks = [new Color(settings.color), new Color(settings.second), new Color('#ffffff')];
    for (let i = 0; i < count; i++) {
      luck[i] = random(0, 1);
      second[i] = random(0, 1);
      extra[i] = i < always ? 0 : i < calm ? 2 : 1;
      const size = settings.size * random(0.7, 1.25);
      mesh.setMatrixAt(i, new Matrix4().makeScale(size, size, size).setPosition(new Vector3(random(-0.5, 0.5) * box.x, random(0, 1) * box.y, random(-0.5, 0.5) * box.z - 1)));
      mesh.setColorAt(i, inks[i % inks.length] ?? new Color());
    }
    geometry.setAttribute('luck', new InstancedBufferAttribute(luck, 1));
    geometry.setAttribute('second', new InstancedBufferAttribute(second, 1));
    geometry.setAttribute('extra', new InstancedBufferAttribute(extra, 1));

    const since = { value: WHIRL * 2 };
    const from = { value: 1 };
    const back = farSide(arena);
    const reach = halfWidthAt(arena, back);
    // The falling ones wrap round in a box. The others start in the goal and wind outwards and up, in arms.
    const time = moving(mesh.material, `
      vec3 home = instanceMatrix[3].xyz;
      float size = instanceMatrix[0][0];
      float blow = smoothstep(0.0, 0.5, since) * (1.0 - smoothstep(${(WHIRL * 0.6).toFixed(2)}, ${WHIRL.toFixed(2)}, since));
      float fall = 0.28 + 0.3 * luck;
      vec3 at;
      at.y = mod(home.y - time * fall, ${box.y.toFixed(1)});
      at.x = mod(home.x + time * wind * (0.6 + second) + 0.35 * sin(time * 0.9 + luck * 40.0) + ${(box.x / 2).toFixed(1)}, ${box.x.toFixed(1)}) - ${(box.x / 2).toFixed(1)};
      at.z = home.z + 0.3 * cos(time * 0.7 + second * 40.0);
      float grown = smoothstep(0.0, 0.25, at.y) * smoothstep(${box.y.toFixed(1)}, ${(box.y - 0.5).toFixed(1)}, at.y);

      float left = since - luck * 1.5;
      float life = clamp(left / ${(WHIRL - 1.5).toFixed(2)}, 0.0, 1.0);
      float away = 1.0 - (1.0 - life) * (1.0 - life);
      float arm = floor(second * ${ARMS.toFixed(1)}) / ${ARMS.toFixed(1)} * 6.2832;
      vec3 whirled = blown(arm + (fract(second * 97.0) - 0.5) * 0.55, away, 0.7 + 0.4 * fract(second * 31.0), 3.4 * (0.35 + fract(luck * 53.0)));
      whirled.y += 0.3 * sin(life * 12.0 + luck * 30.0);
      float shown = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.72, 1.0, life));

      vec3 middle = mix(at + vec3(from * -2.5, 0.0, 0.0) * blow * sin(at.y), whirled, extra);
      grown = mix(grown, shown * 1.85, extra);
      if (extra > 1.5) {
        // Taken along by a gust, behind the fence, as fast as it goes through the trees.
        float flown = ${sinceGust('luck * 2.4 - 1.4')} / 3.6;
        middle = vec3((flown * 2.0 - 1.0) * ${reach.toFixed(2)}, 0.9 + 3.0 * second + 0.4 * sin(flown * 9.0 + luck * 40.0), ${(back - 0.4).toFixed(2)} - 2.6 * fract(luck * 53.0));
        grown = flown < 1.0 ? 1.7 : 0.0;
      }
      float turn = time * (1.6 + 2.0 * luck) * (extra > 1.5 ? 2.0 : 1.0) + blow * 3.0 * luck + second * 40.0;
      vec3 one = vec3(cos(turn), 0.35 * sin(turn * 0.7), sin(turn));
      vec3 two = normalize(vec3(0.3 * sin(turn * 1.3), 1.0, -0.75 + 0.4 * cos(turn)));
      transformed = (middle - home) / size + (one * position.x + two * position.y) * grown;`,
    { uniforms: { since, from, wind: { value: settings.wind } }, attributes: ['luck', 'second', 'extra'] });
    withPath(mesh.material);
    mesh.count = calm;

    // The wind itself: pale breaths along each arm, one after the other, which come and go. Not added to the grass, because
    // light on green turns lime.
    const strips: BufferGeometry[] = [];
    for (let i = 0; i < ARMS * WISPS; i++) {
      const strip = new PlaneGeometry(1, 2, 40, 1);
      const same = (value: number) => new Float32BufferAttribute(new Array(strip.getAttribute('position').count).fill(value), 1);
      strip.setAttribute('arm', same((i / ARMS) * Math.PI * 2 + random(-0.25, 0.25)));
      strip.setAttribute('late', same(Math.floor(i / ARMS) * 0.36 + random(0, 0.12)));
      strip.setAttribute('high', same(random(1.4, 2.8)));
      strips.push(strip);
    }
    const streak = new MeshBasicMaterial({ map: wind(), color: mix(settings.color, '#ffffff', 0.55), transparent: true, depthWrite: false, side: DoubleSide });
    const reachesTo = { value: 0 };
    moving(streak, `
      // Its tail leaves the goal after its head, and it is gone when both have come to the end.
      float away = clamp(reachesTo * 1.6 - late - 0.2 * (0.5 - position.x), 0.0, 1.0);
      vec3 at = blown(arm, away, 0.92, high);
      vec3 next = blown(arm, away + 0.01, 0.92, high);
      // Always broadside to the camera, which looks down on the pitch.
      vec3 across = normalize(cross(next - at, vec3(0.0, 0.49, 0.87)) + 0.00001);
      // It thins out where its way ends, or it would be cut off there.
      transformed = at + across * position.y * 0.6 * (1.0 - smoothstep(0.7, 1.0, away));`, { uniforms: { reachesTo, from }, attributes: ['arm', 'late', 'high'] });
    withPath(streak);
    const winds = new Mesh(joined(strips), streak);
    winds.frustumCulled = false;
    winds.visible = false;
    return {
      object: new Group().add(mesh, winds),
      update(seconds) {
        time.value += seconds;
        since.value = Math.min(WHIRL * 2, since.value + seconds);
        // The rest cost nothing while there is no whirl.
        mesh.count = since.value < WHIRL ? count : calm;
        const blown = since.value / (WHIRL * 0.7);
        winds.visible = blown < 1;
        reachesTo.value = 1 - (1 - Math.min(1, blown)) ** 2;
        streak.opacity = 0.8 * Math.min(1, blown * 6) * Math.min(1, (1 - Math.min(1, blown)) * 3);
      },
      onScore(side) {
        since.value = 0;
        from.value = side === 'left' ? -1 : 1;
      },
    };
  },
});
