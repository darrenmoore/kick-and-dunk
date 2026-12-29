import {
  BoxGeometry, type BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { NEAREST_FIRST } from './shared/blossom.ts';
import { css, drawn, joined, mix, painted } from './shared/build.ts';

const LONG = 15;
const TALL = 0.44;
const NOSE = 1.15;
const CARRIAGES = 6;
/** When somebody scores it comes at once, and this much faster. */
const RUSH = 1.9;

/** Far away on its high track, long and white. It slides by now and then, and rushes past when somebody scores. */
export default definePiece({
  label: 'Bullet train',
  settings: {
    body: { kind: 'color', label: 'Train', default: '#f7fbff' },
    stripe: { kind: 'color', label: 'Stripe', default: '#1f5fd8' },
    track: { kind: 'color', label: 'Track', default: '#d9e2ee' },
    depth: { kind: 'number', label: 'How far back', default: 0.82, min: 0.3, max: 0.88, step: 0.01 },
    height: { kind: 'number', label: 'Height', default: 0.02, min: -0.5, max: 2, step: 0.02 },
    speed: { kind: 'number', label: 'Speed', default: 9, min: 2, max: 30, step: 0.5 },
    wait: { kind: 'number', label: 'Seconds between trains', default: 14, min: 0, max: 60, step: 1 },
  },
  build({ arena, settings, quality }) {
    const object = new Group();
    if (quality === 'low') return { object };
    const { z, horizon, scale, halfWidth } = backdrop(arena, settings.depth);
    const y = horizon + settings.height * scale;

    const map = drawn(2048, 64, (pen) => {
      const across = 2048 / LONG;
      const metal = pen.createLinearGradient(0, 0, 0, 64);
      metal.addColorStop(0, '#ffffff');
      metal.addColorStop(0.45, settings.body);
      metal.addColorStop(1, css(mix(settings.body, '#5a74a8', 0.5)));
      pen.fillStyle = metal;
      pen.fillRect(0, 0, 2048, 64);
      pen.fillStyle = settings.stripe;
      pen.fillRect(0, 38, 2048, 9);
      pen.fillRect(0, 50, 2048, 3);
      const glass = css(mix(settings.stripe, '#0b1838', 0.72));
      for (let x = NOSE * across + 26; x < 2048 - NOSE * across - 30; x += 23) {
        pen.fillStyle = glass;
        pen.fillRect(x, 17, 14, 13);
        pen.fillStyle = '#9fd4ff';
        pen.fillRect(x + 2, 18, 5, 5);
      }
      pen.fillStyle = css(mix(settings.body, '#31456e', 0.6));
      for (let i = 1; i < CARRIAGES; i++) pen.fillRect((i * 2048) / CARRIAGES - 3, 4, 6, 60);
      pen.fillStyle = glass;
      for (const way of [-1, 1]) {
        pen.save();
        if (way > 0) pen.translate(2048, 0);
        pen.scale(-way, 1);
        // The driver's window, half way up the nose, and a lamp near its tip.
        pen.beginPath();
        pen.moveTo(NOSE * across * 0.58, 20);
        pen.lineTo(NOSE * across * 0.98, 9);
        pen.lineTo(NOSE * across * 0.98, 22);
        pen.fill();
        pen.fillStyle = '#fff6b0';
        pen.fillRect(NOSE * across * 0.2, 36, 16, 6);
        pen.fillStyle = glass;
        pen.restore();
      }
    });
    const half = LONG / 2;
    const outline = new Shape();
    outline.moveTo(-half + 0.05, 0);
    outline.lineTo(half - 0.05, 0);
    outline.bezierCurveTo(half + 0.06, TALL * 0.28, half - 0.35, TALL * 0.42, half - NOSE * 0.6, TALL * 0.78);
    outline.quadraticCurveTo(half - NOSE * 0.8, TALL, half - NOSE * 1.15, TALL);
    outline.lineTo(-half + NOSE * 1.15, TALL);
    outline.quadraticCurveTo(-half + NOSE * 0.8, TALL, -half + NOSE * 0.6, TALL * 0.78);
    outline.bezierCurveTo(-half + 0.35, TALL * 0.42, -half - 0.06, TALL * 0.28, -half + 0.05, 0);
    const side = new ShapeGeometry(outline, 8);
    const at = side.getAttribute('position');
    side.setAttribute('uv', new Float32BufferAttribute(
      Array.from({ length: at.count }, (_, i) => [at.getX(i) / LONG + 0.5, at.getY(i) / TALL]).flat(), 2));
    const train = new Mesh(side, new MeshBasicMaterial({ map }));
    train.scale.setScalar(scale);
    train.position.set(0, y, z);

    const light = mix(settings.track, '#ffffff', 0.4);
    const dark = mix(settings.track, '#5a6f96', 0.45);
    const reach = halfWidth / scale;
    const parts: BufferGeometry[] = [
      painted(new BoxGeometry(reach * 2, 0.07, 0.1).translate(0, -0.035, 0), light),
      painted(new BoxGeometry(reach * 2, 0.06, 0.08).translate(0, -0.1, 0), dark),
    ];
    for (let x = -Math.floor(reach / 1.3) * 1.3; x < reach; x += 1.3) parts.push(painted(new BoxGeometry(0.12, 0.8, 0.06).translate(x, -0.5, -0.02), dark));
    const track = new Mesh(joined(parts), new MeshBasicMaterial({ vertexColors: true }));
    track.position.set(0, y, z - 0.02);
    track.scale.setScalar(scale);
    track.renderOrder = train.renderOrder = NEAREST_FIRST.train;
    object.add(track, train);

    const whole = (reach + half) * 2;
    // The first one is already on its way, so nobody has to wait to find out there is a train.
    let along = whole * 0.3;
    let way = 1;
    let rush = 1;
    function update(seconds: number) {
      along += seconds * settings.speed * rush;
      if (along > whole + settings.wait * settings.speed) {
        along = 0;
        way *= -1;
      }
      if (along > whole) rush = 1;
      train.visible = along < whole;
      train.position.x = way * (along - whole / 2) * scale;
    }
    update(0);
    return {
      object,
      update,
      onScore() {
        rush = RUSH;
        // Just out of the picture, if there is none to be seen.
        if (along > whole) {
          along = whole * 0.12;
          way *= -1;
        }
      },
    };
  },
});
