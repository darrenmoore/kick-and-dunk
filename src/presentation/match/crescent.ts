import { BufferAttribute, BufferGeometry, type Camera, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import { behindBall } from '../effects/shared/behind_ball.ts';
import { vivid } from '../effects/shared/sparks.ts';

/** Pictures it remembers, and steps between two of them: a foot goes two metres in three pictures, and straight lines would show. */
const MOST = 16;
const STEPS = 5;
const ROWS = (MOST - 1) * STEPS + 1;
const WHITE = new Color('#ffffff');

/** The curved streak that a kicking foot or a dunking hand cuts through the air: thick at the front, drawn out to a point behind. */
export function createCrescent() {
  // Three points across: colour at both edges, nearly white in between.
  const position = new BufferAttribute(new Float32Array(ROWS * 3 * 3), 3).setUsage(DynamicDrawUsage);
  const light = new BufferAttribute(new Float32Array(ROWS * 3 * 4), 4).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry().setAttribute('position', position).setAttribute('color', light);
  geometry.setIndex(Array.from({ length: ROWS - 1 }, (_, i) => [0, 1].flatMap((side) => {
    const a = i * 3 + side;
    return [a, a + 1, a + 3, a + 3, a + 1, a + 4];
  })).flat());
  const object = behindBall(new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide })));
  object.frustumCulled = false;
  object.visible = false;
  let past: { at: Vector3; age: number }[] = [];
  const [here, ahead, along, across, toCamera] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const tint = new Color();
  const middle = new Color();

  /** On a smooth line through all of them. */
  function pointAt(share: number, out: Vector3): Vector3 {
    const i = Math.min(past.length - 2, Math.floor(share));
    const t = share - i;
    const point = (index: number) => past[Math.max(0, Math.min(past.length - 1, index))]?.at ?? out;
    const [a, b, c, d] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    const curve = (p: number, q: number, r: number, s: number) =>
      0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
    return out.set(curve(a.x, b.x, c.x, d.x), curve(a.y, b.y, c.y, d.y), curve(a.z, b.z, c.z, d.z));
  }

  return {
    object,
    draw(at: Vector3 | undefined, color: string, camera: Camera, seconds: number) {
      if (!at && !past.length) return;
      const { seconds: length, width, brightness } = cfg('effects.crescent');
      for (const each of past) each.age += seconds;
      past = past.filter(({ age }) => age < length).slice(0, MOST - 1);
      if (at && seconds > 0) past.unshift({ at: at.clone(), age: 0 });
      object.visible = past.length > 1;
      if (!object.visible) return;
      tint.copy(vivid(color));
      middle.copy(tint).lerp(WHITE, 0.75);
      const rows = (past.length - 1) * STEPS + 1;
      const oldest = Math.max(0.001, past.at(-1)?.age ?? 0);
      const newest = past[0]?.age ?? 0;
      for (let i = 0; i < rows; i++) {
        pointAt(i / STEPS, here);
        pointAt(Math.max(0, (i + (i === rows - 1 ? -0.5 : 0.5)) / STEPS), ahead);
        along.subVectors(ahead, here);
        const share = i / (rows - 1);
        across.crossVectors(along, toCamera.subVectors(camera.position, here)).normalize()
          .multiplyScalar((width / 2) * Math.min(1, share * 6 + 0.25) * (1 - share) ** 0.8 * (i === rows - 1 ? -1 : 1));
        const fade = brightness * (1 - share) ** 0.6 * (1 - Math.min(1, newest / length)) * Math.min(1, oldest / 0.03);
        for (const [side, sign] of [[0, -1], [1, 0], [2, 1]] as const) {
          position.setXYZ(i * 3 + side, here.x + across.x * sign, here.y + across.y * sign, here.z + across.z * sign);
          const ink = side === 1 ? middle : tint;
          light.setXYZW(i * 3 + side, ink.r, ink.g, ink.b, fade);
        }
      }
      geometry.setDrawRange(0, (rows - 1) * 12);
      position.needsUpdate = light.needsUpdate = true;
    },
  };
}
