import { BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { drawn, joined, mix, painted, repeatable } from './shared/build.ts';
import { diorama, EYE, lensOf } from './shared/diorama.ts';
import { pictures } from './shared/pictures.ts';

const LONG = 58;
const ROUND = 17.5;
const CHEER_SECONDS = 9;

/** A round airship in stripes, lit by the last sun from above. */
function balloon(body: string, stripe: string, tail: string): BufferGeometry {
  const skin = painted(new SphereGeometry(1, 28, 16).rotateZ(Math.PI / 2), body);
  const at = skin.getAttribute('position');
  const color: number[] = [];
  for (let i = 0; i < at.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => (at.getComponent(i, k) + at.getComponent(i + 1, k) + at.getComponent(i + 2, k)) / 3) as [number, number, number];
    const round = Math.atan2(z, y);
    const ink = new Color(x > 0.8 || x < -0.86 ? stripe : round > 0.5 && round < 0.95 ? stripe : body);
    ink.lerp(new Color('#2b3f86'), Math.max(0, 0.42 - y * 0.62)).lerp(new Color('#ffffff'), Math.max(0, y - 0.55) * 0.5);
    for (let k = 0; k < 3; k++) color.push(ink.r, ink.g, ink.b);
  }
  skin.setAttribute('color', new Float32BufferAttribute(color, 3)).deleteAttribute('uv');
  const parts = [skin.scale(LONG, ROUND, ROUND)];
  const box = (w: number, h: number, d: number, ink: Color | string) => {
    const part = painted(new BoxGeometry(w, h, d), ink);
    part.deleteAttribute('uv');
    parts.push(part);
    return part;
  };
  for (const way of [-1, 1]) {
    box(19, 15, 1.6, mix(tail, '#ffffff', way > 0 ? 0.1 : 0)).translate(-LONG * 0.86, way * 12, 0);
    box(4, 19, 1.8, stripe).translate(-LONG * 0.86 - 9, way * 12, 0);
  }
  box(17, 1.8, 26, mix(tail, '#1a2a60', 0.35)).translate(-LONG * 0.86, 0, 6);
  box(24, 6, 7, mix(body, '#31406f', 0.55)).translate(6, -ROUND - 2.4, 0);
  for (let i = 0; i < 4; i++) box(3.6, 2.6, 0.5, '#ffe08a').translate(-2.5 + i * 5.4, -ROUND - 2.2, 3.8);
  return joined(parts);
}

/** Goes slowly round and round over the river with a sign on each side, which shows stars when somebody scores. */
export default definePiece({
  label: 'Airship',
  settings: {
    body: { kind: 'color', label: 'Airship', default: '#fff0d8' },
    stripe: { kind: 'color', label: 'Stripes', default: '#ff5a4a' },
    tail: { kind: 'color', label: 'Tail', default: '#3f8fe8' },
    away: { kind: 'number', label: 'Metres away', default: 470, min: 200, max: 1500, step: 10 },
    across: { kind: 'number', label: 'Left or right', default: -7.45, min: -14, max: 14, step: 0.05 },
    round: { kind: 'number', label: 'How wide its round is', default: 1.15, min: 0, max: 8, step: 0.05 },
    height: { kind: 'number', label: 'Height above the horizon', default: 0.05, min: -1.5, max: 1.5, step: 0.01 },
    seconds: { kind: 'number', label: 'Seconds for one round', default: 80, min: 20, max: 300, step: 5 },
  },
  build({ arena, settings, quality }) {
    // Settings are metres beside the fence.
    const metre = settings.away / lensOf(arena).zoom;
    const ship = new Group();
    const hull = new Mesh(balloon(settings.body, settings.stripe, settings.tail), new MeshBasicMaterial({ vertexColors: true }));
    // Left the name of the game, right stars for a goal.
    const map = drawn(1024, 128, (pen) => {
      pen.fillStyle = '#14245c';
      pen.fillRect(0, 0, 512, 128);
      const random = repeatable(9);
      pen.fillStyle = 'rgb(255 255 255 / 0.12)';
      for (let i = 0; i < 60; i++) pen.fillRect(random(0, 512), random(0, 128), 3, 3);
      pen.save();
      pen.translate(256, 66);
      pen.scale(1.28, 1.28);
      pictures.logo.paint(pen, { main: '#ffffff', second: '#ffb84a', line: '#0c163c' });
      pen.restore();
      pen.fillStyle = '#5a5a5a';
      pen.fillRect(512, 0, 512, 128);
      pen.fillStyle = '#ffffff';
      for (let n = 0; n < 4; n++) {
        pen.beginPath();
        for (let i = 0; i < 10; i++) {
          const out = i % 2 ? 21 : 48;
          pen.lineTo(576 + n * 128 + Math.sin((i / 5) * Math.PI) * out, 68 - Math.cos((i / 5) * Math.PI) * out);
        }
        pen.fill();
      }
    });
    map.repeat.x = 0.5;
    const side = () => new PlaneGeometry(56, 14).translate(0, -1, ROUND + 0.5);
    const sign = new Mesh(joined([side(), side().rotateY(Math.PI)]), new MeshBasicMaterial({ map }));
    hull.frustumCulled = sign.frustumCulled = false;
    ship.add(hull, sign);
    if (quality === 'low') ship.remove(sign);

    let time = 0;
    let cheer = 0;
    const [white, team] = [new Color('#ffffff'), new Color()];
    return {
      object: diorama(arena).add(ship),
      update(seconds) {
        time += seconds;
        cheer = Math.max(0, cheer - seconds);
        // Coming by on the near side it flies to the right, and we see the sign best at the start.
        const angle = Math.PI * 1.35 + (time / settings.seconds) * Math.PI * 2;
        ship.position.set(
          (settings.across + settings.round * Math.cos(angle)) * metre,
          EYE + (settings.height + 0.05 * Math.sin(time * 0.31)) * metre,
          -settings.away - settings.round * metre * Math.sin(angle),
        );
        ship.rotation.y = Math.atan2(Math.cos(angle), -Math.sin(angle));
        // It nods for joy.
        ship.rotation.z = 0.02 * Math.sin(time * 0.5) + Math.min(1, cheer / 2) * 0.09 * Math.sin(time * 2.6);
        map.offset.x = cheer > 0 ? 0.5 : 0;
        sign.material.color.copy(cheer > 0 ? team : white);
      },
      onScore(side) {
        cheer = CHEER_SECONDS;
        team.set(side === 'right' ? arena.colors.left : arena.colors.right).lerp(white, 0.15).multiplyScalar(1.5);
      },
    };
  },
});
