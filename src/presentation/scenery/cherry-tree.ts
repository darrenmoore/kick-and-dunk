import { InstancedBufferAttribute, MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { blossomInks, gustAt, NEAREST_FIRST, puff } from './shared/blossom.ts';
import { atPlaces, css, drawn, mix, moving, repeatable } from './shared/build.ts';

const CELL = 640;
/** How long the trees shake after a score, in seconds. */
const SHAKES = 3.5;

type Puffs = readonly (readonly [x: number, y: number, radius: number])[];
interface Look { trunk: readonly (readonly [number, number])[]; branches: readonly (readonly [number, number, number, number, number])[]; behind: Puffs; front: Puffs; hangs?: boolean }

// Each is drawn in a box 100 wide and 100 high, with y down and the ground at 100.
const LOOKS: readonly Look[] = [
  {
    trunk: [[50, 101], [47, 86], [52, 72], [49, 58]],
    branches: [[50, 74, 28, 60, 3.4], [51, 70, 74, 57, 3.4], [49, 60, 38, 38, 3], [49, 60, 62, 36, 3]],
    behind: [[22, 46, 14], [78, 44, 14], [50, 24, 16], [34, 32, 15], [66, 31, 15]],
    front: [[14, 53, 10], [30, 50, 12], [86, 51, 10], [70, 50, 12], [50, 42, 14], [38, 25, 12], [61, 22, 12], [24, 36, 10], [77, 35, 10], [50, 15, 9]],
  },
  {
    trunk: [[58, 101], [55, 88], [46, 76], [48, 62]],
    branches: [[48, 78, 20, 66, 3.6], [47, 66, 70, 50, 3.4], [47, 64, 34, 42, 3], [22, 67, 12, 58, 2]],
    behind: [[18, 52, 13], [40, 34, 17], [66, 38, 16], [84, 48, 10]],
    front: [[9, 58, 8], [22, 60, 9], [28, 43, 13], [46, 24, 13], [58, 46, 13], [75, 50, 11], [64, 27, 11], [44, 48, 9], [90, 53, 7]],
  },
  {
    trunk: [[48, 101], [51, 84], [47, 66], [52, 42]],
    branches: [[50, 60, 30, 36, 3], [50, 56, 72, 34, 3], [51, 46, 50, 22, 3]],
    behind: [[28, 34, 14], [72, 33, 14], [50, 20, 15]],
    front: [[38, 26, 11], [62, 25, 11], [20, 42, 9], [80, 41, 9], [50, 32, 11]],
    hangs: true,
  },
];

/** In full blossom. They sway a little, and shake when somebody scores. */
export default definePiece({
  label: 'Cherry tree',
  startsAt: { x: -3, z: -2.4 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 3.2, min: 1.5, max: 9, step: 0.1 },
    blossom: { kind: 'color', label: 'Blossom', default: '#ff9cc6' },
    trunk: { kind: 'color', label: 'Trunk', default: '#6a4038' },
    sway: { kind: 'number', label: 'Swaying', default: 1, min: 0, max: 3, step: 0.1 },
  },
  build({ arena, places, settings, quality }) {
    const cell = quality === 'low' ? CELL / 2 : CELL;
    const map = drawn(cell * LOOKS.length, cell, (pen) => {
      const random = repeatable(41);
      const inks = blossomInks(settings.blossom);
      const back = { shade: inks.shade.clone().multiplyScalar(0.86), main: inks.main.clone().lerp(inks.shade, 0.55), light: inks.main };
      const dark = css(mix(settings.trunk, '#1a1030', 0.45));
      LOOKS.forEach(({ trunk, branches, behind, front, hangs }, i) => {
        pen.setTransform(cell / 100, 0, 0, cell / 100, i * cell, 0);
        for (const [x, y, r] of behind) puff(pen, random, x, y, r, back, 130);
        pen.lineCap = pen.lineJoin = 'round';
        for (const [ink, thick, aside] of [[dark, 1, 0], [settings.trunk, 0.62, -0.9], [css(mix(settings.trunk, '#ffd0a0', 0.4)), 0.16, -2]] as const) {
          pen.strokeStyle = ink;
          for (const [x0, y0, x1, y1, wide] of branches) {
            pen.lineWidth = wide * thick;
            pen.beginPath();
            pen.moveTo(x0 + aside * 0.4, y0);
            pen.quadraticCurveTo((x0 + x1) / 2 + aside * 0.4, y0 - 2, x1, y1);
            pen.stroke();
          }
          trunk.slice(1).forEach(([x, y], n) => {
            const [fromX, fromY] = trunk[n] ?? [x, y];
            pen.lineWidth = (8.4 - n * 1.5) * thick;
            pen.beginPath();
            pen.moveTo(fromX + aside, fromY);
            pen.lineTo(x + aside, y);
            pen.stroke();
          });
        }
        // Its foot stands in grass and fallen petals, or it would look cut off.
        const [footX = 50] = trunk[0] ?? [];
        for (let n = 0; n < 60; n++) {
          pen.fillStyle = css(n % 3 ? inks.light : inks.main);
          pen.beginPath();
          pen.ellipse(footX + random(-1, 1) * random(4, 15), 98.6 + random(-1.6, 1), 1.5, 0.7, 0, 0, 7);
          pen.fill();
        }
        if (hangs) {
          // Long strings of blossom, hanging almost to the ground.
          for (let n = 0; n < 46; n++) {
            const x = 10 + (n / 45) * 80 + random(-1.5, 1.5);
            const from = 26 + Math.abs(x - 50) * 0.36;
            const long = random(20, 42) - Math.abs(x - 50) * 0.1;
            for (let d = 0; d < long; d += 1.15) {
              const at = d / long;
              pen.fillStyle = css(inks.main.clone().lerp(random(0, 1) > 0.45 ? inks.light : inks.shade, random(0.1, 0.7)));
              pen.beginPath();
              pen.arc(x + Math.sin(d * 0.12 + n) * 1.2 + random(-0.6, 0.6), from + d, 1.5 * (1 - at * 0.62), 0, 7);
              pen.fill();
            }
          }
        }
        for (const [x, y, r] of front) puff(pen, random, x, y, r, inks, 170);
      });
    });
    const standing = fromFence(arena, places);
    const { height } = settings;
    const card = new PlaneGeometry(height, height, 6, 6).translate(0, height / 2, 0);
    // Neighbours look different, whatever order they are listed in.
    card.setAttribute('look', new InstancedBufferAttribute(Float32Array.from(standing, (_, i) => i % LOOKS.length), 1));
    const material = new MeshBasicMaterial({ map, alphaTest: 0.5 });
    const shake = { value: 0 };
    const time = moving(material, `
      vMapUv.x = (vMapUv.x + look) / ${LOOKS.length.toFixed(1)};
      float beat = time + instanceMatrix[3].x * 1.3;
      float up = position.y / ${height.toFixed(2)};
      float gust = ${gustAt('instanceMatrix[3].x')};
      transformed.x += up * up * (swaying * (0.05 * sin(beat * 0.9) + gust * (0.2 + 0.05 * sin(time * 7.0 + beat))) + shake * 0.12 * sin(time * 9.0 + instanceMatrix[3].x));
      transformed.xy += up * swaying * (0.014 + 0.014 * gust + shake * 0.03) * vec2(sin(beat * 2.1 + position.y * 4.0), sin(beat * 1.7 + position.x * 5.0));`,
    { uniforms: { swaying: { value: settings.sway }, shake }, attributes: ['look'] });
    map.anisotropy = 1;
    const object = atPlaces(card, material, standing);
    object.renderOrder = NEAREST_FIRST.trees;
    return {
      object,
      update(seconds) {
        time.value += seconds;
        shake.value = Math.max(0, shake.value - seconds / SHAKES);
      },
      onScore: () => void (shake.value = 1),
    };
  },
});
