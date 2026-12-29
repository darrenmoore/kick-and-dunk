import { BoxGeometry, type BufferGeometry, Group, MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { atPlaces, css, drawn, glow, joined, mix, painted, plane, toon } from '../scenery/shared/build.ts';
import { picture } from '../scenery/shared/pictures.ts';

const LONG = 2.4;
const HIGH = 0.72;
const DEEP = 0.36;
const LAMPS = [-0.8, 0, 0.8];

/** Runs along X, with its front to the camera, until it is turned. */
export default definePiece({
  label: 'Barrier',
  settings: {
    body: { kind: 'color', label: 'Barrier', default: '#454766' },
    stripes: { kind: 'color', label: 'Stripes', default: '#ffc52a' },
    arrows: { kind: 'color', label: 'Arrows', default: '#ff4fc0' },
    lights: { kind: 'color', label: 'Lights', default: '#30d5ff' },
  },
  build({ places, settings, quality }) {
    const { body } = settings;
    const map = drawn(1024, 304, (pen) => {
      const dark = css(mix(body, '#0c0a22', 0.7));
      const fade = pen.createLinearGradient(0, 0, 0, 304);
      fade.addColorStop(0, css(mix(body, '#ffffff', 0.12)));
      fade.addColorStop(1, css(mix(body, '#0c0a22', 0.35)));
      pen.fillStyle = fade;
      pen.fillRect(0, 0, 1024, 304);
      pen.strokeStyle = dark;
      pen.lineWidth = 10;
      pen.strokeRect(24, 24, 976, 256);
      pen.fillStyle = dark;
      pen.fillRect(0, 206, 1024, 98);
      pen.save();
      pen.beginPath();
      pen.rect(0, 214, 1024, 90);
      pen.clip();
      pen.fillStyle = settings.stripes;
      for (let x = -60; x < 1100; x += 100) pen.fill(new Path2D(`M${x} 304 l60 -90 h50 l-60 90 Z`));
      pen.restore();
      pen.translate(512, 118);
      pen.scale(1.6, 1.6);
      picture('arrows').paint(pen, { main: settings.arrows, second: settings.arrows, line: dark });
    });
    const solid: BufferGeometry[] = [
      painted(new BoxGeometry(LONG, HIGH, DEEP).translate(0, HIGH / 2, 0), body),
      painted(new BoxGeometry(LONG + 0.08, 0.12, DEEP + 0.12).translate(0, 0.06, 0), mix(body, '#0c0a22', 0.55)),
      painted(new BoxGeometry(LONG + 0.06, 0.09, DEEP + 0.08).translate(0, HIGH, 0), mix(body, '#ffffff', 0.2)),
    ];
    const face = (turn: number) => new PlaneGeometry(LONG, HIGH - 0.12).translate(0, HIGH / 2 + 0.04, DEEP / 2 + 0.01).rotateY(turn);
    const lamps = LAMPS.map((x) => painted(new BoxGeometry(0.5, 0.07, 0.12).translate(x, HIGH + 0.075, 0), mix(settings.lights, '#ffffff', 0.45)));

    const object = new Group();
    const block = atPlaces(joined(solid), toon(), places);
    block.castShadow = true;
    object.add(
      block,
      atPlaces(joined([face(0), face(Math.PI)]), new MeshBasicMaterial({ map }), places),
      atPlaces(joined(lamps), new MeshBasicMaterial({ vertexColors: true }), places),
    );
    if (quality === 'low') return { object };
    const light = glow();
    object.add(atPlaces(joined(LAMPS.map((x) => plane(1.1, 0.6, settings.lights).translate(x, HIGH + 0.09, 0.08))), light, places));
    let time = 0;
    return {
      object,
      update(seconds) {
        time += seconds;
        light.opacity = 0.7 + 0.2 * Math.sin(time * 2);
      },
    };
  },
});
