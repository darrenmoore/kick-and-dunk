import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, RepeatWrapping,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { drawn, glow, joined, mix, ORDER, painted, plane, toon } from './shared/build.ts';

const POST_EVERY = 1.75;
const WIRES_PER_METRE = 5;
const TILE = 4;

/** Criss-cross wire that joins up on every side. */
function wire() {
  const map = drawn(256, 256, (pen) => {
    pen.strokeStyle = '#ffffff';
    pen.lineWidth = 7;
    const step = 256 / TILE;
    for (let i = -TILE; i <= TILE * 2; i++) {
      for (const way of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(i * step, 0);
        pen.lineTo(i * step + way * 256, 256);
        pen.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

export default definePiece({
  label: 'Fence',
  settings: {
    height: { kind: 'number', label: 'Height', default: 2.2, min: 1, max: 6, step: 0.1 },
    raise: { kind: 'number', label: 'Starts this high', default: 0, min: 0, max: 3, step: 0.1 },
    metal: { kind: 'color', label: 'Metal', default: '#3a2a55' },
    lights: { kind: 'switch', label: 'Strip lights', default: true },
    lightColor: { kind: 'color', label: 'Light colour', default: '#ff4fe0' },
  },
  build({ arena, settings, quality }) {
    const object = new Group();
    const { height, raise } = settings;
    const top = raise + height;
    const steel: BufferGeometry[] = [];
    const mesh: BufferGeometry[] = [];
    const bars: BufferGeometry[] = [];
    const halos: BufferGeometry[] = [];
    // Each end is lit in its own team's colour, like the line on the floor.
    const inks = { far: settings.lightColor, left: arena.colors.left, right: arena.colors.right };
    const light = mix(settings.metal, '#b9a0ff', 0.14);

    for (const side of sides(arena)) {
      const { length } = side;
      const gaps = Math.max(1, Math.round(length / POST_EVERY));
      for (let i = 0; i <= gaps; i++) {
        const x = (i / gaps - 0.5) * length;
        const post = new CylinderGeometry(0.045, 0.055, height + 0.1, 8).translate(x, raise + height / 2, 0);
        const cap = new CylinderGeometry(0.03, 0.07, 0.08, 8).translate(x, top + 0.08, 0);
        steel.push(along(painted(post, settings.metal), side), along(painted(cap, light), side));
      }
      for (const [y, thick] of [[top, 0.035], [raise + height * 0.52, 0.02], [raise + 0.12, 0.03]] as const) {
        const rail = new CylinderGeometry(thick, thick, length, 6).rotateZ(Math.PI / 2).translate(0, y, 0);
        steel.push(along(painted(rail, light), side));
      }
      if (!raise) {
        const kerb = new BoxGeometry(length, 0.16, 0.24).translate(0, 0.08, 0);
        steel.push(along(painted(kerb, mix(settings.metal, '#1a1030', 0.3)), side));
      }

      const net = new PlaneGeometry(length, height).translate(0, raise + height / 2, 0);
      const uv = net.getAttribute('uv');
      const wires = WIRES_PER_METRE / TILE;
      net.setAttribute('uv', new Float32BufferAttribute(
        Array.from({ length: uv.count }, (_, i) => [uv.getX(i) * length * wires, uv.getY(i) * height * wires]).flat(), 2));
      mesh.push(along(net, side));

      if (!settings.lights) continue;
      const ink = new Color(inks[side.name]);
      for (let i = 0; i < gaps; i += 2) {
        const x = ((i + 0.5) / gaps - 0.5) * length;
        const long = Math.min(1.5, (length / gaps) * 0.86);
        const y = raise + 0.24;
        const bar = new BoxGeometry(long, 0.075, 0.05).translate(x, y, 0.09);
        bars.push(along(painted(bar, ink.clone().lerp(new Color('#ffffff'), 0.3)), side));
        halos.push(along(plane(long * 1.7, 0.75, ink).translate(x, y, 0.13), side));
        if (raise) continue;
        const onGround = plane(long * 1.8, 1.1, ink.clone().multiplyScalar(0.6)).rotateX(-Math.PI / 2);
        halos.push(along(onGround.translate(x, 0.03, 0.35), side));
      }
    }

    object.add(new Mesh(joined(steel), toon()));
    const net = new Mesh(joined(mesh), new MeshBasicMaterial({
      map: wire(), color: mix(settings.metal, '#000000', 0.5), side: DoubleSide,
      transparent: true, opacity: 0.9, depthWrite: false,
    }));
    net.renderOrder = ORDER.fence;
    object.add(net);
    if (bars.length) object.add(new Mesh(joined(bars), new MeshBasicMaterial({ vertexColors: true })));
    if (halos.length && quality === 'high') {
      const halo = new Mesh(joined(halos), glow('#ffffff', 0.85));
      halo.renderOrder = ORDER.glow;
      object.add(halo);
    }
    return { object };
  },
});
