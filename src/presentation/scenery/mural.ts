import { MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { atPlaces, drawn, ORDER } from './shared/build.ts';
import { picture, pictureChoices } from './shared/pictures.ts';

const MARGIN = 12;

/** Its place is the middle of the picture. */
export default definePiece({
  label: 'Painted picture',
  startsAt: { y: 1.2, z: 0.07 },
  settings: {
    picture: { kind: 'choice', label: 'Picture', default: 'logo', options: pictureChoices },
    main: { kind: 'color', label: 'Main colour', default: '#a24fd0' },
    second: { kind: 'color', label: 'Second colour', default: '#e0803a' },
    line: { kind: 'color', label: 'Edge', default: '#2a1440' },
    strength: { kind: 'number', label: 'How strong', default: 0.9, min: 0.1, max: 1, step: 0.05 },
    height: { kind: 'number', label: 'Height', default: 1.8, min: 0.2, max: 6, step: 0.1 },
  },
  build({ arena, places, settings }) {
    const standing = fromFence(arena, places);
    const { width, paint } = picture(settings.picture);
    const high = 100 + MARGIN * 2;
    const wide = width + MARGIN * 2;
    const sharpness = 512 / high;
    const map = drawn(Math.round(wide * sharpness), 512, (pen) => {
      pen.scale(sharpness, sharpness);
      pen.translate(wide / 2, high / 2);
      paint(pen, settings);
    });
    const object = atPlaces(
      new PlaneGeometry((settings.height * wide) / high, settings.height),
      new MeshBasicMaterial({ map, transparent: true, opacity: settings.strength, depthWrite: false }),
      standing,
    );
    object.renderOrder = ORDER.onFence;
    return { object };
  },
});
