import { BufferAttribute, BufferGeometry, type Camera, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import { behindBall } from '../effects/shared/behind_ball.ts';

/** Pictures it remembers. */
const MOST = 60;
/** Further than any ball flies between two pictures, in metres. */
const JUMP = 2.5;
const UP = new Vector3(0, 1, 0);

/** Every colour of the rainbow side by side, along the way a ball has flown. The first colour is always on top. */
export function createRainbowTrail() {
  const { colors } = cfg('effects.rainbowTrail');
  const inks = colors.map((color) => new Color(color));
  const row = inks.length * 2;
  const position = new BufferAttribute(new Float32Array(MOST * row * 3), 3).setUsage(DynamicDrawUsage);
  const light = new BufferAttribute(new Float32Array(MOST * row * 4), 4).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry().setAttribute('position', position).setAttribute('color', light);
  // Each band has corners of its own, so that two colours meet in a clean line.
  geometry.setIndex(Array.from({ length: MOST - 1 }, (_, i) => inks.flatMap((_ink, band) => {
    const a = i * row + band * 2;
    return [a, a + 1, a + row, a + row, a + 1, a + row + 1];
  })).flat());
  const object = behindBall(new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide })));
  object.frustumCulled = false;
  object.visible = false;
  let past: { at: Vector3; age: number; on: boolean }[] = [];
  const along = new Vector3();
  const across = new Vector3();
  const toCamera = new Vector3();

  return {
    object,
    draw(at: { x: number; y: number; z: number }, on: boolean, camera: Camera, seconds: number) {
      if (!on && !past.length) return;
      const { seconds: length, width, brightness } = cfg('effects.rainbowTrail');
      for (const each of past) each.age += seconds;
      past = past.filter(({ age }) => age < length).slice(0, MOST - 1);
      const last = past[0];
      if (last && Math.hypot(at.x - last.at.x, at.y - last.at.y, at.z - last.at.z) > JUMP) past = [];
      if (seconds > 0 && on) past.unshift({ at: new Vector3(at.x, at.y, at.z), age: 0, on });
      object.visible = past.length > 1;
      if (!object.visible) return;
      past.forEach((here, i) => {
        const left = 1 - here.age / length;
        along.subVectors((past[i - 1] ?? here).at, (past[i + 1] ?? here).at);
        across.crossVectors(along, toCamera.subVectors(camera.position, here.at)).normalize();
        if (across.dot(UP) < 0) across.negate();
        const wide = width * Math.min(1, left * 2.5);
        inks.forEach((ink, band) => {
          for (const side of [0, 1]) {
            const corner = i * row + band * 2 + side;
            const out = (0.5 - (band + side) / inks.length) * wide;
            position.setXYZ(corner, here.at.x + across.x * out, here.at.y + across.y * out, here.at.z + across.z * out);
            light.setXYZW(corner, ink.r, ink.g, ink.b, brightness * Math.min(1, left * 1.8));
          }
        });
      });
      geometry.setDrawRange(0, (past.length - 1) * inks.length * 6);
      position.needsUpdate = light.needsUpdate = true;
    },
  };
}
