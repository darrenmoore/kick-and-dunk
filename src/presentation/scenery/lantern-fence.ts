import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  LatheGeometry, PlaneGeometry, Quaternion, RepeatWrapping, Vector2, Vector3,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { flower, gustAt } from './shared/blossom.ts';
import { css, drawn, joined, mix, moving, painted, repeatable, toon } from './shared/build.ts';

const POST_EVERY = 2.62;
/** Lanterns on each piece of string, and how far it hangs through. */
const EACH = 4;
const SAG = 0.26;
/** Straight pieces that make one hanging string. */
const CORDS = 6;
/** Metres of bamboo in one picture. */
const COVERS = 1.6;
const SWINGS = 3;

/** Split bamboo, tied with dark cord. Joins up with itself. */
const bamboo = (ink: string, high: number) => drawn(512, 256, (pen) => {
  const random = repeatable(17);
  const canes = 16;
  const wide = 512 / canes;
  for (let i = 0; i < canes; i++) {
    const tone = mix(ink, random(0, 1) > 0.5 ? '#fff0a8' : '#b8803a', random(0, 0.3));
    const cane = pen.createLinearGradient(i * wide, 0, (i + 1) * wide, 0);
    cane.addColorStop(0, css(tone.clone().multiplyScalar(0.6)));
    cane.addColorStop(0.3, css(tone.clone().lerp(mix(ink, '#ffffff', 0.7), 0.5)));
    cane.addColorStop(1, css(tone.clone().multiplyScalar(0.62)));
    pen.fillStyle = cane;
    pen.fillRect(i * wide, 0, wide, 256);
    pen.fillStyle = css(tone.clone().multiplyScalar(0.42));
    for (let y = random(10, 90); y < 256; y += random(80, 130)) pen.fillRect(i * wide, y, wide, 3);
  }
  const shade = pen.createLinearGradient(0, 0, 0, 256);
  shade.addColorStop(0, 'rgb(40 30 10 / 0)');
  shade.addColorStop(1, 'rgb(130 60 20 / 0.32)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, 512, 256);
  for (const y of [70, 176]) {
    pen.fillStyle = css(mix(ink, '#6a5020', 0.35));
    pen.fillRect(0, y, 512, 20 / high);
    pen.fillStyle = css(mix(ink, '#ffffff', 0.35));
    pen.fillRect(0, y, 512, 4);
    pen.fillStyle = '#3a2a3a';
    for (let x = wide; x < 512; x += wide * 4) pen.fillRect(x - 5, y - 5, 10, 20 / high + 10);
  }
});

/** A paper lantern from the front, half a turn of it, so that one flower shows on each side. */
const paper = () => drawn(256, 128, (pen) => {
  const light = pen.createLinearGradient(0, 0, 0, 128);
  light.addColorStop(0, '#d8c8c8');
  light.addColorStop(0.35, '#ffffff');
  light.addColorStop(0.7, '#f4e6e4');
  light.addColorStop(1, '#b89aa8');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 256, 128);
  for (const x of [64, 192]) flower(pen, x, 73, 21, 'rgb(255 255 255 / 0.95)', '#ffcf5a');
  pen.fillStyle = 'rgb(90 20 50 / 0.2)';
  for (let y = 8; y < 128; y += 13) pen.fillRect(0, y, 256, 3);
  // The black rims at both ends, as far as they reach in its shape.
  pen.fillStyle = '#2e2438';
  pen.fillRect(0, 0, 256, 38);
  pen.fillRect(0, 109, 256, 19);
});

/** A low bamboo fence, so that the garden shows over it, with strings of paper lanterns above. */
export default definePiece({
  label: 'Bamboo and paper lanterns',
  settings: {
    height: { kind: 'number', label: 'Height of the bamboo', default: 0.75, min: 0.4, max: 2, step: 0.05 },
    string: { kind: 'number', label: 'Height of the lanterns', default: 2.25, min: 1.2, max: 5, step: 0.05 },
    window: { kind: 'switch', label: 'No lanterns in the middle', default: true },
    bamboo: { kind: 'color', label: 'Bamboo', default: '#ffc860' },
    posts: { kind: 'color', label: 'Posts', default: '#7a4632' },
    lanternOne: { kind: 'color', label: 'First lantern', default: '#ff4a3a' },
    lanternTwo: { kind: 'color', label: 'Second lantern', default: '#ffffff' },
    lanternThree: { kind: 'color', label: 'Third lantern', default: '#ff8fbf' },
  },
  build({ arena, settings }) {
    const { height } = settings;
    const wood: BufferGeometry[] = [];
    const panels: BufferGeometry[] = [];
    const spots: Vector3[] = [];
    const cap = mix(settings.bamboo, '#fff6c8', 0.35);

    for (const side of sides(arena)) {
      const { length, x: atX, z: atZ, turn } = side;
      const most = length / POST_EVERY;
      // An odd number on the far side, so that its middle is a window and not a post.
      const gaps = side.name === 'far' ? 2 * Math.max(0, Math.round((most - 1) / 2)) + 1 : Math.max(1, Math.round(most));
      for (let i = 0; i <= gaps; i++) {
        const x = (i / gaps - 0.5) * length;
        wood.push(
          along(painted(new CylinderGeometry(0.05, 0.065, settings.string, 6).translate(x, settings.string / 2, 0), settings.posts), side),
          along(painted(new CylinderGeometry(0.02, 0.1, 0.1, 6).translate(x, settings.string + 0.04, 0), mix(settings.posts, '#ffd27a', 0.45)), side),
          along(painted(new CylinderGeometry(0.1, 0.12, 0.14, 6).translate(x, 0.07, 0), mix(settings.posts, '#2a1a30', 0.4)), side),
        );
      }
      wood.push(
        along(painted(new CylinderGeometry(0.05, 0.05, length, 8).rotateZ(Math.PI / 2).translate(0, height, 0), cap), side),
        along(painted(new BoxGeometry(length, 0.1, 0.16).translate(0, 0.05, 0), mix(settings.posts, '#2a1a30', 0.3)), side),
      );
      const panel = new PlaneGeometry(length, height).translate(0, height / 2, 0.02);
      const uv = panel.getAttribute('uv');
      panel.setAttribute('uv', new Float32BufferAttribute(
        Array.from({ length: uv.count }, (_, i) => [(uv.getX(i) * length) / COVERS, uv.getY(i)]).flat(), 2));
      panels.push(along(panel, side));

      const place = (x: number, y: number) => new Vector3(x, y, 0.02).applyAxisAngle(new Vector3(0, 1, 0), turn).add(new Vector3(atX, 0, atZ));
      const wide = length / gaps;
      const hang = (t: number) => settings.string - 0.05 - SAG * 4 * t * (1 - t);
      for (let i = 0; i < gaps; i++) {
        if (settings.window && side.name === 'far' && i === (gaps - 1) / 2) continue;
        const from = (i / gaps - 0.5) * length;
        for (let n = 0; n < EACH; n++) spots.push(place(from + ((n + 0.5) / EACH) * wide, hang((n + 0.5) / EACH)));
        for (let n = 0; n < CORDS; n++) {
          const [a, b] = [n / CORDS, (n + 1) / CORDS];
          const drop = hang(b) - hang(a);
          const cord = new BoxGeometry(Math.hypot(wide / CORDS, drop) * 1.02, 0.018, 0.018)
            .applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.atan2(drop, wide / CORDS)))
            .translate(from + ((a + b) / 2) * wide, (hang(a) + hang(b)) / 2, 0.02);
          wood.push(along(painted(cord, '#4a3040'), side));
        }
      }
    }

    // Its own 0 is the string it hangs from.
    const shape = [[0.05, -0.375], [0.055, -0.335], [0.12, -0.27], [0.135, -0.2], [0.12, -0.13], [0.06, -0.07], [0.055, -0.035], [0, -0.03]] as const;
    const lantern = new LatheGeometry(shape.map(([out, y]) => new Vector2(out, y)), 8);
    const material = new MeshBasicMaterial({ map: paper() });
    const swing = { value: 0 };
    const time = moving(material, `
      float beat = time * 1.5 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z;
      float lean = 0.09 * sin(beat) + 0.05 * sin(beat * 1.9) 
        + 0.42 * ${gustAt('instanceMatrix[3].x')} + swing * 0.75 * sin(time * 7.0 + instanceMatrix[3].x * 1.4);
      transformed.xy = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * transformed.xy;`, { uniforms: { swing } });
    const lanterns = new InstancedMesh(lantern, material, spots.length);
    const inks = [settings.lanternOne, settings.lanternTwo, settings.lanternOne, settings.lanternThree].map((ink) => mix(ink, '#ffffff', 0.04));
    spots.forEach((spot, i) => {
      lanterns.setMatrixAt(i, new Matrix4().setPosition(spot));
      const ink = inks[i % inks.length];
      if (ink) lanterns.setColorAt(i, ink);
    });
    const map = bamboo(settings.bamboo, 1);
    map.wrapS = RepeatWrapping;
    const object = new Group();
    object.add(new Mesh(joined(wood), toon()), new Mesh(joined(panels), new MeshBasicMaterial({ map })), lanterns);
    return {
      object,
      update(seconds) {
        time.value += seconds;
        swing.value = Math.max(0, swing.value - seconds / SWINGS);
      },
      onScore: () => void (swing.value = 1),
    };
  },
});
