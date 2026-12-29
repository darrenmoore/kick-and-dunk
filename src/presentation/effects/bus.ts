import {
  type BufferGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, SphereGeometry,
} from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { drawn, joined, painted } from '../scenery/shared/build.ts';
import { busAt } from './shared/drive.ts';
import { outlined } from './shared/outlined.ts';

const LONG = 7.2, DEEP = 1.9, FLOOR = 1.95, TOP = 2.58;
const RED = '#e8262f', DARK = '#b0152a', CREAM = '#fff0cf', GLASS = '#26307e', LIT = '#ffe9a0';
const WHEELS = [-2.3, 2.35];

/** A flat box with round corners, standing up and facing +Z, with its front at `z`. */
function slab(x0: number, x1: number, y0: number, y1: number, round: number, z: number, deep: number, color: string): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(x0 + round, y0);
  shape.lineTo(x1 - round, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + round);
  shape.lineTo(x1, y1 - round);
  shape.quadraticCurveTo(x1, y1, x1 - round, y1);
  shape.lineTo(x0 + round, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - round);
  shape.lineTo(x0, y0 + round);
  shape.quadraticCurveTo(x0, y0, x0 + round, y0);
  const made = painted(new ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, z - deep), color);
  made.deleteAttribute('uv');
  return made;
}

/** Everything but the wheels. Its front points to +X and its side to the camera. */
function coach(): BufferGeometry {
  const half = LONG / 2;
  const front = DEEP / 2;
  const windows = Array.from({ length: 6 }, (_, i) => slab(-half + 0.35 + i * 1.02, -half + 1.24 + i * 1.02, 1.0, 1.7, 0.1, front + 0.02, 0.05, i % 2 ? LIT : GLASS));
  return joined([
    slab(-half, half, 0.32, FLOOR, 0.22, front, DEEP, RED),
    slab(-half, half, 0.62, 0.72, 0.02, front + 0.015, DEEP + 0.03, CREAM),
    // The open deck: a wall in front and one behind, so that there is somewhere to stand.
    slab(-half, half, FLOOR - 0.12, TOP, 0.12, front, 0.1, RED),
    slab(-half, half, FLOOR - 0.12, TOP, 0.12, -front + 0.1, 0.1, DARK),
    slab(-half, half, TOP - 0.05, TOP + 0.03, 0.03, front + 0.03, 0.14, CREAM),
    slab(half - 0.12, half, FLOOR - 0.12, TOP + 0.02, 0.05, front, DEEP, RED),
    slab(-half, -half + 0.12, FLOOR - 0.12, TOP, 0.05, front, DEEP, DARK),
    ...windows,
    // The driver's window and door.
    slab(half - 0.86, half + 0.02, 0.95, 1.72, 0.08, front + 0.02, DEEP + 0.03, GLASS),
    ...WHEELS.map((x) => painted(new CylinderGeometry(0.52, 0.52, 0.12, 22, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2 + Math.PI / 2).translate(x, 0.36, front), DARK))
      .map((arch) => { arch.deleteAttribute('uv'); return arch; }),
    ...[0.62, -0.62].map((z) => { const lamp = painted(new SphereGeometry(0.12, 10, 8).translate(half, 0.72, z), '#fff8c8'); lamp.deleteAttribute('uv'); return lamp; }),
  ]);
}

function wheel(): BufferGeometry {
  return joined([
    painted(new CylinderGeometry(0.4, 0.4, 0.26, 22).rotateX(Math.PI / 2), '#241c38'),
    painted(new CylinderGeometry(0.23, 0.23, 0.29, 16).rotateX(Math.PI / 2), '#ffc531'),
    ...[0, 1, 2].map((i) => painted(new CylinderGeometry(0.035, 0.035, 0.42, 5).rotateZ((i / 3) * Math.PI).translate(0, 0, 0.14), '#8a5a10')),
  ]);
}

/** The words along the side of the open deck. The score is in front of the middle, so they are on both sides of it. */
const sign = () => drawn(1536, 128, (pen) => {
  pen.font = "italic 900 88px 'Exo 2', 'Trebuchet MS', sans-serif";
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#ffe04a';
  pen.strokeStyle = '#7a0d1e';
  pen.lineJoin = 'round';
  pen.lineWidth = 16;
  for (const [x, words] of [[70, '★'], [368, 'CHAMPS'], [648, '★'], [888, '★'], [1168, 'CHAMPS'], [1466, '★']] as const) {
    pen.strokeText(words, x, 68);
    pen.fillText(words, x, 68);
  }
});

/** An open-top bus. 0,0,0 is the road under its middle, and its top deck is `ending.effects.bus.deck` high. */
const bus: Effect = {
  label: 'Open-top bus',
  seconds: () => cfg('ending.effects.bus.seconds'),
  shownAt: 'goal',
  closeUp: 3.4,
  build() {
    const wheels = WHEELS.map((x) => {
      const each = outlined(wheel(), 0.014, false);
      each.position.set(x, 0.4, DEEP / 2 - 0.06);
      return each;
    });
    const words = new Mesh(new PlaneGeometry(6.6, 0.55).translate(0, 2.24, DEEP / 2 + 0.025), new MeshBasicMaterial({ map: sign(), transparent: true, depthWrite: false }));
    const body = new Group().add(outlined(coach(), 0.016), words);
    const whole = new Group().add(body, ...wheels);
    return {
      object: new Group().add(whole),
      start() {},
      draw(age) {
        const { x, y, tilt } = busAt(age);
        whole.position.x = x;
        body.position.y = y;
        body.rotation.z = tilt;
        for (const each of wheels) each.rotation.z = -age * cfg('ending.effects.street.speed') / 0.4;
      },
    };
  },
};
export default bus;
