import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, RepeatWrapping, type Texture } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { floorInks, groundGeometry, type Zone } from '../arena/ground.ts';
import { pitchMarkings } from '../arena/markings.ts';
import type { FloorStyle } from '../arena/piece.ts';
import { css, drawn, joined, mix, ORDER, repeatable } from '../scenery/shared/build.ts';
import { groundMaterial } from './shared/ground_material.ts';

/** Metres for one drawing of the sand: a light band and a dark one. Six go into the usual pitch, so both halves look the same. */
const SAND_METRES = 3;
/** Metres for one drawing of the stones: two waves across, and three black bands deep. */
const STONES_METRES = 2.4;
const SIZE = 1024;
/** Above the sand and under the white lines. */
const LIFT = 0.006;

// Kept, because copies share them: dragging a slider in the arena tool does not draw them again.
const kept = new Map<string, Texture>();
function keep(name: string, metres: number, draw: (pen: CanvasRenderingContext2D) => void): Texture {
  let map = kept.get(name);
  if (!map) {
    // Only the last few, or trying out colours would fill the memory.
    if (kept.size > 5) kept.clear();
    map = drawn(SIZE, SIZE, draw);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.setScalar(1 / metres);
    kept.set(name, map);
  }
  return map.clone();
}

/** How far a wave pushes a line aside at this height. It fits into the drawing a whole number of times. */
const swell = (y: number, times: number) => Math.sin((y / SIZE) * Math.PI * 2 * times);

/** Beach sand, raked in wide waves, one way and the other. Joins up with itself. */
const sand = (light: string, dark: string) => keep(`sand ${light} ${dark}`, SAND_METRES, (pen) => {
  const random = repeatable(11);
  const wave = (x: number, from = 0, to = SIZE) => {
    for (let y = from; y <= to; y += 16) pen.lineTo(x + swell(y, 1) * 52, y);
  };
  pen.fillStyle = light;
  pen.fillRect(0, 0, SIZE, SIZE);
  pen.fillStyle = dark;
  pen.beginPath();
  wave(SIZE * 0.25);
  for (let y = SIZE; y >= 0; y -= 16) pen.lineTo(SIZE * 0.75 + swell(y, 1) * 52, y);
  pen.fill();
  // The teeth of the rake: a shadow with the light on its edge beside it.
  for (let i = 0; i < 32; i++) {
    const x = (i + 0.5) * (SIZE / 32);
    for (const aside of [-SIZE, 0, SIZE]) {
      for (const [shift, ink] of [[0, 'rgb(110 56 20 / 0.13)'], [5, 'rgb(255 240 200 / 0.13)']] as const) {
        pen.strokeStyle = ink;
        pen.lineWidth = 5;
        pen.beginPath();
        wave(x + aside + shift);
        pen.stroke();
      }
    }
  }
  for (let i = 0; i < 7000; i++) {
    pen.fillStyle = random(0, 1) > 0.5 ? 'rgb(255 246 214 / 0.22)' : 'rgb(96 48 20 / 0.14)';
    const size = random(1.5, 4);
    pen.fillRect(random(0, SIZE), random(0, SIZE), size, size);
  }
});

/** Small black and white stones laid in waves, as on the promenades of Brazil and Portugal. Joins up with itself. */
const stones = (light: string, dark: string) => keep(`stones ${light} ${dark}`, STONES_METRES, (pen) => {
  const random = repeatable(5);
  pen.fillStyle = light;
  pen.fillRect(0, 0, SIZE, SIZE);
  pen.fillStyle = dark;
  const band = SIZE / 4;
  for (let i = -1; i <= 4; i++) {
    // Fat where the wave is high and thin where it is low, which makes it seem to roll.
    const edge = (x: number, side: number) => (i + 0.5) * band + Math.sin((x / SIZE) * Math.PI * 4) * band * 0.34 + side * band * (0.25 + 0.1 * Math.cos((x / SIZE) * Math.PI * 4));
    pen.beginPath();
    for (let x = 0; x <= SIZE; x += 16) pen.lineTo(x, edge(x, -1));
    for (let x = SIZE; x >= 0; x -= 16) pen.lineTo(x, edge(x, 1));
    pen.fill();
  }
  // The gaps between the stones, which are all a little different.
  const stone = SIZE / 48;
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      pen.fillStyle = `rgb(${random(0, 1) > 0.5 ? '255 250 235' : '60 40 70'} / ${random(0, 0.13)})`;
      pen.fillRect(x * stone, y * stone, stone - 2, stone - 2);
    }
  }
  pen.fillStyle = 'rgb(120 96 110 / 0.16)';
  for (let i = 0; i < 48; i++) {
    pen.fillRect(i * stone - 1, 0, 2, SIZE);
    pen.fillRect(0, i * stone - 1, SIZE, 2);
  }
});

/** A big sun of two colours of sand, in the middle of the pitch. */
function sun(arena: Arena, ink: Color, rays: Color): Mesh {
  const half = arena.pitch.width * cfg('arenas.markings.circle') * 0.93;
  const map = drawn(768, 768, (pen) => {
    pen.translate(384, 384);
    pen.fillStyle = css(rays);
    pen.lineCap = pen.lineJoin = 'round';
    for (let i = 0; i < 16; i++) {
      pen.save();
      pen.rotate((i / 16) * Math.PI * 2);
      pen.beginPath();
      const long = i % 2 ? 300 : 366;
      pen.moveTo(-34, -206);
      pen.quadraticCurveTo(i % 2 ? -22 : 34, -(206 + long) / 2, 0, -long);
      pen.quadraticCurveTo(i % 2 ? 22 : 52, -(206 + long) / 2, 34, -206);
      pen.closePath();
      pen.fill();
      pen.restore();
    }
    pen.lineWidth = 18;
    for (const [radius, colour] of [[178, ink], [142, rays]] as const) {
      pen.strokeStyle = css(colour);
      pen.beginPath();
      pen.arc(0, 0, radius, 0, 7);
      pen.stroke();
    }
    pen.fillStyle = css(ink);
    pen.beginPath();
    pen.arc(0, 0, 112, 0, 7);
    pen.fill();
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]].flatMap(([x = 0, z = 0]) => [x * half, LIFT, z * half]), 3));
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2));
  geometry.setAttribute('color', new Float32BufferAttribute(new Array<number>(18).fill(1), 3));
  const material = groundMaterial(map);
  material.transparent = true;
  material.depthWrite = false;
  material.opacity = 0.62;
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = -12;
  return mesh;
}

const colors = [
  { label: 'Light sand', default: '#e0a052' },
  { label: 'Dark sand', default: '#d08c42' },
  { label: 'Light stones', default: '#fff0d6' },
  { label: 'Dark stones', default: '#574b66' },
  { label: 'Sun in the middle', default: '#ffe08a' },
  { label: 'Rays of the sun', default: '#2fb5aa' },
  { label: 'Damp sand by the goals', default: '#a98d6a' },
] as const;

/** Darker, cooler sand inside the big box at each end, as if a wave had just been there. Keeper, ball and lines stand out on it. */
function damp(arena: Arena, times: Color): BufferGeometry {
  const { pitch, goal } = arena;
  const { bigBox, smallBox, lineWidth } = cfg('arenas.markings');
  // As wide as the box that `markings.ts` draws round it.
  const widest = pitch.width / 2 - pitch.corner;
  const small = Math.min(widest, goal.width / 2 + pitch.width * smallBox.besideGoal);
  const half = Math.min(widest, Math.max(small + lineWidth * 3, (pitch.width * bigBox.width) / 2));
  const [near, far] = [pitch.length / 2, pitch.length * (0.5 - bigBox.length)];
  const corners = [[-near, -far], [far, near]].flatMap(([a = 0, b = 0]) => [[a, -half], [a, half], [b, half], [a, -half], [b, half], [b, -half]]);
  const each = (values: (x: number, z: number) => number[], size: number) => new Float32BufferAttribute(corners.flatMap(([x = 0, z = 0]) => values(x, z)), size);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', each((x, z) => [x, LIFT / 2, z], 3));
  geometry.setAttribute('normal', each(() => [0, 1, 0], 3));
  geometry.setAttribute('color', each(() => [times.r, times.g, times.b], 3));
  // The same furrows run on from the dry sand.
  geometry.setAttribute('uv', each((x, z) => [x, z], 2));
  return geometry.setIndex(corners.map((_, i) => i));
}

/**
 * The stones, with the waves nearly gone and darker inside and round each goal: that is where she looks for the ball, and white
 * nets are hard to see on white stones. One picture and one draw, so the waves fade away without a seam.
 */
function promenade(arena: Arena, map: Texture, calm: Color) {
  const { pitch, goal } = arena;
  const material = groundMaterial(map);
  const cheap = material.onBeforeCompile.bind(material);
  const size = (value: number) => value.toFixed(2);
  const fade = `
    float byGoal = smoothstep(${size(pitch.length / 2 - pitch.corner - 0.8)}, ${size(pitch.length / 2 - 0.3)}, abs(place.x))
      * (1.0 - smoothstep(${size(goal.width / 2 + 0.7)}, ${size(goal.width / 2 + 2.6)}, abs(place.y)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${[calm.r, calm.g, calm.b].map((part) => part.toFixed(4)).join(', ')}) * (0.8 + 0.4 * diffuseColor.r), 0.85 * byGoal);`;
  material.onBeforeCompile = (shader, renderer) => {
    cheap(shader, renderer);
    shader.vertexShader = `varying vec2 place;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nplace = position.xz;');
    shader.fragmentShader = `varying vec2 place;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>\n${fade}`);
  };
  material.customProgramCacheKey = () => fade;
  return material;
}

/** A beach court: golden sand, with a promenade of black and white waves all round it. */
export default {
  label: 'Raked sand',
  colors,
  build(arena) {
    const [light, dark, stoneOne, stoneTwo, middle, rays, wet] = floorInks(arena, colors);
    const plain = new Color('#ffffff');
    const zones: Zone[] = [];
    const whole = groundGeometry(arena, [], (zone) => {
      zones.push(zone);
      return plain;
    });
    // Six corners for each patch.
    const corners = (pitch: boolean) => zones.flatMap((zone, i) => ((zone === 'pitch') === pitch ? Array.from({ length: 6 }, (_, n) => i * 6 + n) : []));
    const around = whole.clone().setIndex(corners(false));
    whole.setIndex(corners(true));
    const both = light.clone().lerp(dark, 0.5);
    const pitch = joined([whole, damp(arena, new Color(wet.r / both.r, wet.g / both.g, wet.b / both.b))]);
    const object = new Group().add(pitchMarkings(arena), sun(arena, middle, rays));
    const calm = css(mix(css(stoneTwo), css(stoneOne), 0.2));
    const surfaces = [
      [pitch, groundMaterial(sand(css(light), css(dark)))],
      [around, promenade(arena, stones(css(stoneOne), calm), mix(css(stoneTwo), css(stoneOne), 0.22))],
    ] as const;
    for (const [geometry, material] of surfaces) {
      const ground = new Mesh(geometry, material);
      ground.receiveShadow = true;
      ground.renderOrder = ORDER.ground;
      object.add(ground);
    }
    return object;
  },
} satisfies FloorStyle;
