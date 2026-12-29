import { BoxGeometry, type BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { joined, moving, toon } from './shared/build.ts';
import { DANCERS, dancer } from './shared/dancers.ts';

/** Seconds from one kick to the next, and how far from the net they stand. */
const VOLLEY = 1.15;
const APART = 1.05;

const number = (geometry: BufferGeometry, name: string, value: number) =>
  geometry.setAttribute(name, new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(value), 1));

/** Friends on the beach who keep a ball in the air over a net, with feet and heads. Stands where its first place is. */
export default definePiece({
  label: 'Foot-volley on the beach',
  startsAt: { z: -2 },
  settings: {
    size: { kind: 'number', label: 'Size', default: 0.85, min: 0.3, max: 3, step: 0.05 },
  },
  build({ arena, places, settings }) {
    const object = new Group();
    const [place] = fromFence(arena, places);
    if (!place) return { object };
    const parts: BufferGeometry[] = [];
    // `hop` says when somebody jumps: just as the ball is there.
    const put = (what: BufferGeometry[], x: number, turn: number, hop: number) =>
      parts.push(...what.map((each) => number(each.rotateY(turn).translate(x, 0, 0), 'hop', hop)));
    const still = (what: BufferGeometry[]) => put(what.map((each) => number(each, 'arm', 0)), 0, 0, 0);
    [[-1, 0], [1, 1]].forEach(([side = 1, who = 0]) => {
      const one = DANCERS[who * 2];
      const two = DANCERS[who * 2 + 1];
      if (one) put(dancer(one), side * APART, -side * 0.75, 1 + who);
      if (two) put(dancer(two).map((each) => each.translate(0, 0, -0.3)), side * (APART + 0.55), -side * 0.65, 0.5);
    });
    still([-0.02, 0.02].map((y) => wood(new BoxGeometry(0.02, 0.02, 0.9).translate(0, 0.62 + y * 6, 0), '#fff6e0')));
    still(Array.from({ length: 6 }, (_, i) => wood(new BoxGeometry(0.014, 0.24, 0.014).translate(0, 0.62, -0.4 + i * 0.16), '#fff6e0')));
    still([-0.47, 0.47].map((z) => wood(new CylinderGeometry(0.025, 0.025, 0.8, 6).translate(0, 0.4, z), '#ff5a6e')));
    const material = toon();
    const cheer = { value: 0 };
    const time = moving(material, `
      float beat = time / ${VOLLEY.toFixed(2)};
      // Those who kick jump on their turn. The two behind them bob along.
      float turn = hop > 1.5 ? beat + 1.0 : beat;
      float jump = hop > 0.75 ? pow(max(0.0, cos(turn * 3.1416)), 6.0) * 0.2 : hop * 0.05 * (1.0 + sin(beat * 6.2832 + position.z));
      if (hop < 0.1) jump = 0.0;
      else jump += cheer * 0.22 * abs(sin(time * 7.0 + hop * 2.0));
      transformed.y += jump;
      if (arm > 0.5) transformed.y += max(0.0, length(position.xz - vec2(sign(position.x) * ${APART.toFixed(2)}, 0.0)) - 0.1) * (0.5 * sin(time * 3.0 + arm * 2.0 + hop) + cheer * 1.6);`,
    { uniforms: { cheer }, attributes: ['hop', 'arm'] });
    const ball = new Mesh(joined([
      wood(new SphereGeometry(0.1, 10, 8), '#fffaf0'),
      ...[0, 1, 2].map((i) => wood(new SphereGeometry(0.045, 6, 5).translate(Math.cos(i * 2.1) * 0.065, Math.sin(i * 2.1) * 0.065, 0.045), i ? '#ff8a1e' : '#2f86f0')),
    ]), toon());
    object.add(new Mesh(joined(parts), material), ball);
    object.position.set(place.x, place.y + 0.03, place.z);
    object.rotation.y = (place.turn * Math.PI) / 180;
    object.scale.setScalar(place.size * settings.size);
    function update(seconds: number) {
      time.value += seconds;
      cheer.value = Math.max(0, cheer.value - seconds / 4);
      const beat = time.value / VOLLEY;
      const t = beat % 1;
      // From the left one to the right one on even beats, and back on odd ones.
      const way = Math.floor(beat) % 2 ? -1 : 1;
      ball.position.set(way * (t * 2 - 1) * (APART - 0.16), 0.62 + 3.4 * t * (1 - t), 0.1);
      ball.rotation.z = -way * time.value * 5;
    }
    update(0);
    return { object, update, onScore: () => void (cheer.value = 1) };
  },
});
