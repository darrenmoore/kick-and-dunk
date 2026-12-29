import {
  BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  RepeatWrapping,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { css, drawn, joined, mix, painted, repeatable, toon } from './shared/build.ts';

const THICK = 0.24;
const WIDTH = 2048;
const HEIGHT = 256;
/** How many metres of wall one picture covers. */
const COVERS = 9;

/** Low, so that a fence can stand on it: give the fence the same "starts this high". */
export default definePiece({
  label: 'Concrete wall',
  settings: {
    height: { kind: 'number', label: 'Height', default: 0.8, min: 0.3, max: 3, step: 0.1 },
    concrete: { kind: 'color', label: 'Concrete', default: '#3b3566' },
    painted: { kind: 'switch', label: 'Neon triangles', default: true },
    paintOne: { kind: 'color', label: 'First paint', default: '#e0409a' },
    paintTwo: { kind: 'color', label: 'Second paint', default: '#3f7fe0' },
  },
  build({ arena, settings }) {
    const { height, concrete } = settings;
    const map = drawn(WIDTH, HEIGHT, (pen) => {
      const random = repeatable(31);
      const fade = pen.createLinearGradient(0, 0, 0, HEIGHT);
      fade.addColorStop(0, css(mix(concrete, '#ffffff', 0.08)));
      fade.addColorStop(1, css(mix(concrete, '#0a0620', 0.4)));
      pen.fillStyle = fade;
      pen.fillRect(0, 0, WIDTH, HEIGHT);
      for (let i = 0; i < 70; i++) {
        pen.fillStyle = `rgb(${random(0, 1) > 0.5 ? '255 255 255' : '10 5 30'} / ${random(0.02, 0.07)})`;
        pen.beginPath();
        pen.ellipse(random(60, WIDTH - 60), random(0, HEIGHT), random(12, 58), random(6, 30), 0, 0, Math.PI * 2);
        pen.fill();
      }
      pen.fillStyle = css(mix(concrete, '#0a0620', 0.55));
      for (let x = 0; x < WIDTH; x += WIDTH / 4) pen.fillRect(x, 0, 6, HEIGHT);
      if (!settings.painted) return;
      pen.lineJoin = 'miter';
      const count = 8;
      const wide = WIDTH / count;
      for (let i = 0; i < count; i++) {
        const up = i % 2 === 0;
        const [tip, base] = up ? [44, HEIGHT - 26] : [HEIGHT - 26, 44];
        pen.strokeStyle = [settings.paintOne, settings.paintTwo][Math.floor(i / 2 + i) % 2] ?? settings.paintOne;
        for (const [thick, strength] of [[38, 0.18], [16, 0.85]] as const) {
          pen.globalAlpha = strength;
          pen.lineWidth = thick;
          pen.beginPath();
          pen.moveTo(i * wide + 24, base);
          pen.lineTo((i + 0.5) * wide, tip);
          pen.lineTo((i + 1) * wide - 24, base);
          if (i % 3) pen.closePath();
          pen.stroke();
        }
      }
      pen.globalAlpha = 1;
    });
    map.wrapS = RepeatWrapping;

    const blocks: BufferGeometry[] = [];
    const faces: BufferGeometry[] = [];
    for (const side of sides(arena)) {
      const { length } = side;
      const body = new BoxGeometry(length + THICK, height, THICK).translate(0, height / 2, 0);
      const cap = new BoxGeometry(length + THICK * 1.4, 0.07, THICK * 1.4).translate(0, height, 0);
      blocks.push(
        along(painted(body, new Color(concrete).multiplyScalar(0.7)), side),
        along(painted(cap, mix(concrete, '#b9a0ff', 0.25)), side),
      );
      const face = new PlaneGeometry(length, height).translate(0, height / 2, THICK / 2 + 0.01);
      const uv = face.getAttribute('uv');
      face.setAttribute('uv', new Float32BufferAttribute(
        Array.from({ length: uv.count }, (_, i) => [(uv.getX(i) * length) / COVERS, uv.getY(i)]).flat(), 2));
      faces.push(along(face, side));
    }
    const object = new Group();
    object.add(new Mesh(joined(blocks), toon()), new Mesh(joined(faces), new MeshBasicMaterial({ map })));
    return { object };
  },
});
