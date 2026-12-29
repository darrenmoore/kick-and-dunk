import { Color, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop, farSide, sides } from './shared/backdrop.ts';
import { css, drawn, joined, mix, painted, repeatable } from './shared/build.ts';

const WIDTH = 2048;
const HEIGHT = 512;
const TURN = (Math.PI * 2) / WIDTH;
/** How many metres beside the fence one picture covers. */
const COVERS = 11;
/** How far the trees down the sides open out, as a part of a right angle. */
const SPREAD = 0.14;

export default definePiece({
  label: 'Treetops and town lights',
  settings: {
    leaves: { kind: 'color', label: 'Trees', default: '#2a1540' },
    lights: { kind: 'color', label: 'Lights', default: '#ff8248' },
    lightAmount: { kind: 'number', label: 'How many lights', default: 0.5, min: 0, max: 1, step: 0.05 },
    depth: { kind: 'number', label: 'How far back', default: 0.17, min: 0.05, max: 0.85, step: 0.01 },
    height: { kind: 'number', label: 'Height', default: 1, min: 0.3, max: 2, step: 0.05 },
  },
  build({ arena, settings, quality }) {
    const { z, horizon, scale, halfWidth } = backdrop(arena, settings.depth);
    const random = repeatable(5);
    const map = drawn(quality === 'low' ? WIDTH / 2 : WIDTH, quality === 'low' ? HEIGHT / 2 : HEIGHT, (pen) => {
      pen.scale(pen.canvas.width / WIDTH, pen.canvas.height / HEIGHT);
      // Drawn again one picture to each side, so that it joins up when repeated.
      const blob = (x: number, y: number, r: number, ink: string) => {
        pen.fillStyle = ink;
        for (const shift of [-WIDTH, 0, WIDTH]) {
          pen.beginPath();
          pen.arc(x + shift, y, r, 0, Math.PI * 2);
          pen.fill();
        }
      };
      const { r, g, b } = new Color(settings.lights).convertLinearToSRGB();
      const shine = (strength: number) => `rgb(${r * 255} ${g * 255} ${b * 255} / ${strength})`;
      const soft = (x: number, y: number, radius: number, strength: number) => {
        for (const shift of [-WIDTH, 0, WIDTH]) {
          const light = pen.createRadialGradient(x + shift, y, 0, x + shift, y, radius);
          light.addColorStop(0, shine(strength));
          light.addColorStop(0.4, shine(strength * 0.35));
          light.addColorStop(1, shine(0));
          pen.fillStyle = light;
          pen.fillRect(x + shift - radius, y - radius, radius * 2, radius * 2);
        }
      };
      const bright = css(mix(settings.lights, '#ffe9a0', 0.55));
      const lamps = (count: number, from: number, to: number) => {
        for (let n = 0; n < settings.lightAmount * count; n++) {
          const [x, y, size] = [random(0, WIDTH), random(from, to), random(6, 19)];
          soft(x, y, size * 3.4, random(0.4, 0.85));
          pen.globalAlpha = random(0.5, 1);
          blob(x, y, size * 0.6, bright);
          pen.globalAlpha = 1;
        }
      };
      const bushes = (top: number, waves: number, ink: Color, shiny: number) => {
        const lit = css(ink.clone().lerp(new Color(settings.lights), shiny));
        const at = (x: number) => top + (Math.sin(x * TURN * 3 + top) + Math.sin(x * TURN * 7 + top * 2)) * waves;
        for (let x = 0; x < WIDTH; x += 30) {
          const size = random(16, 50);
          const y = at(x) + random(0, 30);
          blob(x, y, size, css(ink));
          blob(x - size * 0.2, y - size * 0.25, size * 0.6, lit);
          blob(x, y + size * 0.5, size, css(ink));
        }
        pen.fillStyle = css(ink);
        for (let x = 0; x < WIDTH; x += 8) pen.fillRect(x, at(x) + 30, 9, HEIGHT);
      };
      // The town is a warm glow, and shows wherever the dark bushes in front of it dip.
      bushes(90, 8, mix(settings.leaves, settings.lights, 0.3), 0.12);
      lamps(110, 80, 330);
      for (let row = 0; row < 3; row++) {
        const top = 190 + row * 80;
        bushes(top, 34, mix(settings.leaves, settings.lights, 0.03).multiplyScalar(1 - row * 0.2), 0.05);
        lamps(36, top + 30, top + 130);
      }
    });
    map.wrapS = RepeatWrapping;
    const tall = (COVERS * HEIGHT) / WIDTH * scale * settings.height;
    const middle = horizon + 0.32 * scale - tall / 2;
    function trees(length: number, light = 1) {
      const strip = painted(new PlaneGeometry(length, tall), new Color().setScalar(light)).translate(0, middle, 0);
      const uv = strip.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * length) / (COVERS * scale));
      return strip;
    }
    // Down both sides too, for wide screens, turned a little so that they open out towards the camera.
    const wings = sides(arena).filter(({ name }) => name !== 'far').flatMap(({ length, x, turn }) => {
      const way = Math.sign(x);
      // Darker the nearer they are, or the glow of the town would show again and again, in rows.
      return [0, 2.2, 4.4].map((further, i) =>
        trees(length * 1.4, 0.4 / (i + 1)).translate(way * length * 0.7, 0, 0).rotateY(turn - turn * SPREAD)
          .translate(x + way * (farSide(arena) - z + further), 0, z));
    });
    const object = new Mesh(
      joined([trees(halfWidth * 2).translate(0, 0, z), ...wings]),
      new MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4 }),
    );
    return { object };
  },
});
