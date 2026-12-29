import { BoxGeometry, type BufferGeometry, Group, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from 'three';
import { definePiece } from '../arena/piece.ts';
import { atPlaces, css, drawn, glow, joined, mix, painted, plane, toon } from '../scenery/shared/build.ts';

const LONG = 1.5;
const WIDE = 1.2;
const HIGH = 0.05;
const ARROWS = 3;

/** Its arrows point along +X, towards the right goal, until it is turned. */
export default definePiece({
  label: 'Boost pad',
  settings: {
    arrows: { kind: 'color', label: 'Arrows', default: '#20e0ff' },
    base: { kind: 'color', label: 'Base', default: '#3a3a5e' },
    corners: { kind: 'color', label: 'Corners', default: '#ffd02a' },
  },
  build({ places, settings, quality }) {
    const map = drawn(128, 160, (pen) => {
      pen.fillStyle = css(mix(settings.arrows, '#0c1030', 0.88));
      pen.fillRect(0, 0, 128, 160);
      const chevron = (thick: number, ink: string) => {
        pen.strokeStyle = ink;
        pen.lineWidth = thick;
        for (const x of [-128, 0, 128]) {
          pen.beginPath();
          pen.moveTo(x + 26, 12);
          pen.lineTo(x + 78, 80);
          pen.lineTo(x + 26, 148);
          pen.stroke();
        }
      };
      chevron(58, css(mix(settings.arrows, '#0c1030', 0.6)));
      chevron(38, settings.arrows);
      chevron(12, css(mix(settings.arrows, '#ffffff', 0.55)));
    });
    map.wrapS = RepeatWrapping;
    map.repeat.x = ARROWS;

    const rim = mix(settings.base, '#ffffff', 0.18);
    const solid: BufferGeometry[] = [
      painted(new BoxGeometry(LONG, HIGH, WIDE).translate(0, HIGH / 2, 0), settings.base),
      painted(new BoxGeometry(LONG * 0.96, HIGH, WIDE * 0.95).translate(0, HIGH * 0.8, 0), rim),
    ];
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        solid.push(
          painted(new BoxGeometry(0.34, 0.03, 0.09).translate(x * (LONG / 2 - 0.19), HIGH * 1.35, z * (WIDE / 2 - 0.07)), settings.corners),
          painted(new BoxGeometry(0.09, 0.03, 0.34).translate(x * (LONG / 2 - 0.07), HIGH * 1.35, z * (WIDE / 2 - 0.19)), settings.corners),
        );
      }
    }
    const face = new PlaneGeometry(LONG - 0.26, WIDE - 0.26).rotateX(-Math.PI / 2).translate(0, HIGH * 1.35, 0);
    const object = new Group();
    object.add(atPlaces(joined(solid), toon(), places), atPlaces(face, new MeshBasicMaterial({ map }), places));
    if (quality === 'high') {
      const light = plane(LONG * 1.9, WIDE * 1.9, mix(settings.arrows, '#000000', 0.5)).rotateX(-Math.PI / 2).translate(0, HIGH * 1.8, 0);
      object.add(atPlaces(light, glow(), places));
    }
    return { object, update: (seconds) => void (map.offset.x = (map.offset.x - seconds * 0.9) % 1) };
  },
});
