import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { STATIONS } from './shared/bay.ts';
import { wood } from './shared/boats.ts';
import { joined, mix, ORDER } from './shared/build.ts';

/** How far the cable hangs down in the middle, in metres beside the fence. */
const SAG = 0.13;
const PIECES = 18;
/** Seconds that a car waits at each end. */
const REST = 3;

const cable = (t: number) => ({
  x: STATIONS.low.x + (STATIONS.high.x - STATIONS.low.x) * t,
  y: STATIONS.low.y + (STATIONS.high.y - STATIONS.low.y) * t - SAG * 4 * t * (1 - t),
});

/** Two little cars that go up and down between the round mountains. Both dash across when somebody scores. */
export default definePiece({
  label: 'Cable car',
  settings: {
    car: { kind: 'color', label: 'First car', default: '#ff4f3a' },
    second: { kind: 'color', label: 'Second car', default: '#ffc21e' },
    speed: { kind: 'number', label: 'Seconds to the top', default: 15, min: 3, max: 60, step: 1 },
    depth: { kind: 'number', label: 'How far back', default: 0.9, min: 0.6, max: 0.94, step: 0.01 },
  },
  build({ arena, settings }) {
    const { z, scale, horizon } = backdrop(arena, settings.depth);
    const ropes: BufferGeometry[] = [];
    for (const drop of [0, 0.055]) {
      for (let i = 0; i < PIECES; i++) {
        const [a, b] = [cable(i / PIECES), cable((i + 1) / PIECES)];
        ropes.push(wood(new BoxGeometry(Math.hypot(b.x - a.x, b.y - a.y) * 1.02, 0.014, 0.01).rotateZ(Math.atan2(b.y - a.y, b.x - a.x))
          .translate((a.x + b.x) / 2, (a.y + b.y) / 2 + drop, 0), '#4a4a66'));
      }
    }
    const car = (ink: string) => new Mesh(joined([
      wood(new BoxGeometry(0.34, 0.17, 0.05).translate(0, -0.2, 0.03), ink),
      wood(new CylinderGeometry(0.085, 0.085, 0.05, 10).rotateX(Math.PI / 2).translate(-0.17, -0.2, 0.03), ink),
      wood(new CylinderGeometry(0.085, 0.085, 0.05, 10).rotateX(Math.PI / 2).translate(0.17, -0.2, 0.03), ink),
      wood(new BoxGeometry(0.4, 0.075, 0.03).translate(0, -0.18, 0.05), '#dff6ff'),
      wood(new BoxGeometry(0.46, 0.03, 0.06).translate(0, -0.1, 0.03), mix(ink, '#ffffff', 0.6)),
      wood(new BoxGeometry(0.022, 0.13, 0.02).translate(0, -0.04, 0.02), '#4a4a66'),
    ]), paint);
    const paint = new MeshBasicMaterial({ vertexColors: true, transparent: true });
    const cars = [car(settings.car), car(settings.second)];
    const object = new Group();
    object.add(new Mesh(joined(ropes), new MeshBasicMaterial({ vertexColors: true, transparent: true })), ...cars);
    // On the painted mountains, and before everything that stands nearer.
    object.children.forEach((each) => void (each.renderOrder = ORDER.behindFence - 3));
    object.position.set(0, horizon, z + 0.05);
    object.scale.setScalar(scale);

    let gone = settings.speed * 0.4;
    let rush = 0;
    function update(seconds: number) {
      rush = Math.max(0, rush - seconds);
      gone += seconds * (rush ? 4 : 1);
      const whole = settings.speed + REST;
      const trip = Math.floor(gone / whole);
      const t = Math.min(1, (gone % whole) / settings.speed);
      const eased = t * t * (3 - 2 * t);
      cars.forEach((each, i) => {
        const at = cable(((trip + i) % 2 ? 1 - eased : eased) * 0.9 + 0.05);
        each.position.set(at.x, at.y + (i ? 0.055 : 0), i * 0.02);
        each.rotation.z = 0.05 * Math.sin(gone * 1.6 + i * 2);
      });
    }
    update(0);
    return { object, update, onScore: () => void (rush = 4) };
  },
});
