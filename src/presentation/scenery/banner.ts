import { DoubleSide, Group, MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { atPlaces, css, drawn, mix, moving } from './shared/build.ts';
import { picture, pictureChoices } from './shared/pictures.ts';

const WIDTH = 256;

/** Hangs down from its place, so y is the height of the pole it hangs on. */
export default definePiece({
  label: 'Banner',
  startsAt: { y: 2.55, z: 0.15 },
  settings: {
    picture: { kind: 'choice', label: 'Picture', default: 'football', options: pictureChoices },
    cloth: { kind: 'color', label: 'Cloth', default: '#2f62d8' },
    stripe: { kind: 'color', label: 'Stripe', default: '#7fc4ff' },
    ink: { kind: 'color', label: 'Picture colour', default: '#ffffff' },
    height: { kind: 'number', label: 'Height', default: 2, min: 0.8, max: 5, step: 0.1 },
  },
  build({ arena, places, settings }) {
    const standing = fromFence(arena, places);
    const wide = 0.95;
    const { height } = settings;
    const tall = Math.round((WIDTH * height) / wide);
    const map = drawn(WIDTH, tall, (pen) => {
      const dark = css(mix(settings.cloth, '#160a30', 0.72));
      const slant = WIDTH * 0.42;
      const cloth = new Path2D(`M14 10 H${WIDTH - 14} V${tall - slant} L14 ${tall - 4} Z`);
      const fade = pen.createLinearGradient(0, 0, 0, tall);
      fade.addColorStop(0, css(mix(settings.cloth, '#ffffff', 0.12)));
      fade.addColorStop(1, css(mix(settings.cloth, '#2a1050', 0.3)));
      pen.fillStyle = fade;
      pen.fill(cloth);
      pen.save();
      pen.clip(cloth);
      pen.fillStyle = settings.stripe;
      pen.globalAlpha = 0.8;
      for (const [y, thick] of [[tall * 0.7, tall * 0.07], [tall * 0.8, tall * 0.18]] as const) {
        pen.fill(new Path2D(`M0 ${y + slant} L${WIDTH} ${y} v${thick} L0 ${y + slant + thick} Z`));
      }
      pen.globalAlpha = 0.25;
      pen.fill(new Path2D(`M0 0 H${WIDTH * 0.75} L0 ${WIDTH * 0.6} Z`));
      pen.restore();
      pen.strokeStyle = settings.stripe;
      pen.lineWidth = 7;
      pen.stroke(cloth);
      pen.fillStyle = dark;
      pen.fillRect(0, 0, WIDTH, 18);

      const { width, paint } = picture(settings.picture);
      const fit = Math.min((WIDTH * 0.74) / width, (tall * 0.55) / 100);
      pen.translate(WIDTH / 2, tall * 0.4);
      pen.scale(fit, fit);
      paint(pen, { main: settings.ink, second: settings.stripe, line: dark });
    });
    const material = new MeshBasicMaterial({ map, alphaTest: 0.4, side: DoubleSide });
    const time = moving(material, `
      float free = -position.y / ${height.toFixed(2)};
      transformed.z += free * (0.07 + 0.06 * sin(time * 1.6 + position.y * 2.4 + position.x * 1.5 + instanceMatrix[3].x));`);
    const object = new Group();
    object.add(atPlaces(new PlaneGeometry(wide, height, 3, 8).translate(0, -height / 2, 0), material, standing));
    return { object, update: (seconds) => void (time.value += seconds) };
  },
});
