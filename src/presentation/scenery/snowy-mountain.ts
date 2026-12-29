import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { NEAREST_FIRST } from './shared/blossom.ts';
import { css, drawn, mix, ORDER, repeatable } from './shared/build.ts';

const WIDTH = 2048;
const HEIGHT = 512;
/** In the picture the mountain is 100 wide and this high, from 0 at its foot. */
const PEAK = 22;
const TOP = 25;
/** Half as wide as the crater at the top. */
const CRATER = 2.3;

/** Its outline: steep near the top and running out flat, as old volcanoes do. */
const slope = (x: number) => PEAK * Math.max(0, 1 - Math.max(0, Math.abs(x) - CRATER) / (50 - CRATER)) ** 2.5;

/** Alone in the sky, with blue hills in front of its foot. */
export default definePiece({
  label: 'Snowy mountain',
  settings: {
    across: { kind: 'number', label: 'Left or right', default: -7.2, min: -14, max: 14, step: 0.2 },
    height: { kind: 'number', label: 'Height', default: 2.1, min: 0.5, max: 5, step: 0.1 },
    rock: { kind: 'color', label: 'Mountain', default: '#4f7ccc' },
    snow: { kind: 'color', label: 'Snow', default: '#ffffff' },
    mist: { kind: 'color', label: 'Mist', default: '#dff1ff' },
    hills: { kind: 'color', label: 'Far hills', default: '#6fb6c4' },
  },
  build({ arena, settings }) {
    const { z, horizon, scale, halfWidth } = backdrop(arena, 0.94);
    const random = repeatable(9);
    const map = drawn(WIDTH, HEIGHT, (pen) => {
      const unit = WIDTH / 100;
      // From here on x runs from -50 to 50 and y goes up from the foot.
      pen.setTransform(unit, 0, 0, -HEIGHT / TOP, WIDTH / 2, HEIGHT);
      const outline = new Path2D();
      outline.moveTo(-50, 0);
      for (let x = -50; x <= 50; x += 0.5) outline.lineTo(x, slope(x) - (Math.abs(x) < CRATER ? 0.35 + 0.3 * Math.sin(x * 3) : 0));
      outline.lineTo(50, 0);
      pen.clip(outline);
      const body = pen.createLinearGradient(0, 0, 0, PEAK);
      body.addColorStop(0, css(mix(settings.rock, settings.mist, 0.75)));
      body.addColorStop(0.4, css(mix(settings.rock, settings.mist, 0.12)));
      body.addColorStop(1, settings.rock);
      pen.fillStyle = body;
      pen.fillRect(-50, 0, 100, TOP);

      /** A line down the mountain from its top. `way` is how far out it ends, from -1 to 1. */
      const down = (way: number, y: number) => {
        const edge = 50 - (50 - CRATER) * (Math.max(0.001, y) / PEAK) ** 0.4;
        return way * edge;
      };
      // Snow comes down in tongues, longer between the ridges than on them.
      const tongues = 17;
      pen.fillStyle = settings.snow;
      pen.beginPath();
      pen.moveTo(-60, TOP);
      for (let i = 0; i <= tongues * 2; i++) {
        const way = ((i + random(-0.35, 0.35)) / (tongues * 2)) * 2.3 - 1.15;
        const y = i % 2 ? random(12.6, 15.5) : random(7.4, 11.4);
        pen.lineTo(down(way, y), y);
      }
      pen.lineTo(60, TOP);
      pen.fill();

      // The side away from the sun of each ridge: blue on the snow, darker on the rock. The right has more of it.
      const onSnow = css(mix(settings.rock, settings.snow, 0.62));
      const onRock = css(mix(settings.rock, '#23408c', 0.55));
      for (let i = 0; i < 13; i++) {
        const way = (i / 12) * 2 - 1 + random(-0.07, 0.07);
        const wide = random(0.03, 0.08) + (way > 0 ? 0.07 : 0);
        const top = PEAK - (i % 3 ? random(1.5, 7) : 0);
        const foot = random(3, 7);
        const wobble = random(0, 6);
        const bend = (y: number) => 0.022 * Math.sin(y * 0.9 + wobble) * ((PEAK - y) / PEAK);
        const ridge = new Path2D();
        for (let y = top; y > foot; y -= 0.7) ridge.lineTo(down(way + bend(y), y), y);
        for (let y = foot; y < top; y += 0.7) ridge.lineTo(down(way + bend(y) + wide * Math.sin(((top - y) / (top - foot)) * 2.4) * ((PEAK - y) / PEAK) ** 0.4, y), y);
        const ink = pen.createLinearGradient(0, 9, 0, 13);
        ink.addColorStop(0, onRock);
        ink.addColorStop(1, onSnow);
        pen.fillStyle = ink;
        pen.globalAlpha = way > 0.05 ? 0.8 : 0.45;
        pen.fill(ridge);
      }
      pen.globalAlpha = 1;

      // Its foot melts into the morning mist.
      pen.globalCompositeOperation = 'destination-out';
      const fade = pen.createLinearGradient(0, 0, 0, PEAK * 0.36);
      fade.addColorStop(0, 'rgb(0 0 0 / 1)');
      fade.addColorStop(0.35, 'rgb(0 0 0 / 0.75)');
      fade.addColorStop(1, 'rgb(0 0 0 / 0)');
      pen.fillStyle = fade;
      pen.fillRect(-50, 0, 100, PEAK * 0.36);
    });

    const tall = (settings.height * TOP) / PEAK;
    const wide = (settings.height * 100) / PEAK;
    const mountain = new Mesh(
      new PlaneGeometry(wide * scale, tall * scale).translate(settings.across * scale, horizon + (tall / 2 + 0.05) * scale, z),
      new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    mountain.renderOrder = ORDER.behindFence - 2;

    // Two rows of far hills, plain shapes that fade downwards.
    const position: number[] = [];
    const color: number[] = [];
    const reach = halfWidth / scale;
    [
      { depth: 0.9, crest: 0.34, waves: 0.13, ink: mix(settings.hills, settings.mist, 0.45), seed: 1 },
      { depth: 0.885, crest: 0.12, waves: 0.1, ink: new Color(settings.hills), seed: 4 },
    ].forEach(({ depth, crest, waves, ink, seed }) => {
      const cloth = backdrop(arena, depth);
      const low = new Color(settings.mist);
      const at = (x: number) => crest + waves * (Math.sin(x * 0.62 + seed) + 0.6 * Math.sin(x * 1.37 + seed * 2) + 0.16 * Math.sin(x * 5.3) + 0.08 * Math.sin(x * 13));
      const step = 0.2;
      for (let x = -reach; x < reach; x += step) {
        const [a, b] = [at(x), at(x + step)];
        for (const [px, py, top] of [[x, -0.7, 0], [x + step, -0.7, 0], [x + step, b, 1], [x, -0.7, 0], [x + step, b, 1], [x, a, 1]] as const) {
          position.push(px * cloth.scale, cloth.horizon + py * cloth.scale, cloth.z);
          const c = top ? ink : low;
          color.push(c.r, c.g, c.b);
        }
      }
    });
    const hills = new BufferGeometry();
    hills.setAttribute('position', new Float32BufferAttribute(position, 3));
    hills.setAttribute('color', new Float32BufferAttribute(color, 3));
    const farHills = new Mesh(hills, new MeshBasicMaterial({ vertexColors: true }));
    farHills.renderOrder = NEAREST_FIRST.farHills;
    return { object: new Group().add(mountain, farHills) };
  },
});
