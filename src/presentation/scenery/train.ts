import { DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence, halfWidthAt } from './shared/backdrop.ts';
import { css, drawn, joined, mix } from './shared/build.ts';

const LONG = 13;
const TALL = 0.85;
const DEEP = 0.9;
const CARRIAGES = 3;
/** The picture has a strip of plain roof above the side of the train. */
const SIDE = 0.86;

/** Crosses now and then, one way and then the other. Its place is the middle of the track. */
export default definePiece({
  label: 'Passing train',
  startsAt: { y: 2.4, z: -2.65 },
  settings: {
    body: { kind: 'color', label: 'Train', default: '#8f94c8' },
    stripe: { kind: 'color', label: 'Stripe', default: '#2f6aff' },
    windows: { kind: 'color', label: 'Windows', default: '#ffcf5a' },
    speed: { kind: 'number', label: 'Speed', default: 7, min: 2, max: 20, step: 0.5 },
    wait: { kind: 'number', label: 'Seconds between trains', default: 9, min: 0, max: 60, step: 1 },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const object = new Group();
    if (quality === 'low') return { object };
    const map = drawn(2048, 160, (pen) => {
      const high = 160 * SIDE;
      const top = 160 - high;
      const dark = css(mix(settings.body, '#120a30', 0.78));
      pen.fillStyle = css(mix(settings.body, '#120a30', 0.35));
      pen.fillRect(0, 0, 2048, top + 2);
      const metal = pen.createLinearGradient(0, top, 0, 160);
      metal.addColorStop(0, css(mix(settings.body, '#ffffff', 0.35)));
      metal.addColorStop(0.5, settings.body);
      metal.addColorStop(1, css(mix(settings.body, '#120a30', 0.5)));
      pen.fillStyle = metal;
      pen.fillRect(0, top, 2048, high);
      pen.fillStyle = dark;
      pen.fillRect(30, top + high * 0.2, 1988, high * 0.4);
      pen.fillStyle = settings.stripe;
      pen.fillRect(0, top + high * 0.72, 2048, high * 0.14);
      for (let x = 70; x < 1970; x += 62) {
        const glass = pen.createLinearGradient(0, top + high * 0.24, 0, top + high * 0.56);
        glass.addColorStop(0, css(mix(settings.windows, '#ffffff', 0.35)));
        glass.addColorStop(1, settings.windows);
        pen.fillStyle = glass;
        pen.fillRect(x, top + high * 0.25, 48, high * 0.3);
      }
      pen.fillStyle = dark;
      for (let i = 1; i < CARRIAGES; i++) pen.fillRect((i * 2048) / CARRIAGES - 8, top, 16, high);
    });
    const half = LONG / 2;
    const outline = new Shape();
    outline.moveTo(-half, 0);
    outline.lineTo(half, 0);
    outline.quadraticCurveTo(half + 0.02, TALL * 0.35, half - 0.45, TALL * 0.72);
    outline.quadraticCurveTo(half - 0.8, TALL, half - 1.3, TALL);
    outline.lineTo(-half + 1.3, TALL);
    outline.quadraticCurveTo(-half + 0.8, TALL, -half + 0.45, TALL * 0.72);
    outline.quadraticCurveTo(-half - 0.02, TALL * 0.35, -half, 0);
    const side = new ShapeGeometry(outline, 6).translate(0, 0, DEEP / 2);
    const at = side.getAttribute('position');
    side.setAttribute('uv', new Float32BufferAttribute(
      Array.from({ length: at.count }, (_, i) => [at.getX(i) / LONG + 0.5, (at.getY(i) / TALL) * SIDE]).flat(), 2));
    const roof = new PlaneGeometry(LONG - 2.5, DEEP).rotateX(-Math.PI / 2).translate(0, TALL, 0);
    roof.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: 4 }, () => [0.5, 0.96]).flat(), 2));
    const geometry = joined([side, roof]);
    const material = new MeshBasicMaterial({ map, side: DoubleSide });

    const trains = standing.map((place, i) => {
      const train = new Mesh(geometry, material);
      train.position.set(place.x, place.y, place.z);
      train.scale.setScalar(place.size);
      object.add(train);
      const reach = halfWidthAt(arena, place.z) + (LONG * place.size) / 2;
      // The first one is already on its way, so nobody has to wait to find out there is a train.
      return { train, middle: place.x, reach, along: reach * 0.4, way: i % 2 ? -1 : 1 };
    });
    function move(seconds: number) {
      for (const one of trains) {
        one.along += seconds * settings.speed;
        if (one.along > one.reach * 2 + settings.wait * settings.speed) {
          one.along = 0;
          one.way *= -1;
        }
        one.train.visible = one.along < one.reach * 2;
        one.train.position.x = one.middle + one.way * (one.along - one.reach);
      }
    }
    move(0);
    return { object, update: move };
  },
});
