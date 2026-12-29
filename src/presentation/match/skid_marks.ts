import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import { vivid } from '../effects/shared/sparks.ts';

/** Places along one mark. */
const MOST = 40;
/** Above the painted lines, and under the marks beneath people. */
const LIFT = 0.018, ORDER = -5;
const WHITE = new Color('#ffffff');
/** What is left of the light once they are cold. */
const COOLED = new Color('#8a8a96');

/** Two stripes that shoes leave on the ground. They glow in somebody's colour, cool down and fade. */
function createSkid() {
  // Each stripe is five points wide: nothing, colour, nearly white, colour, nothing.
  const wide = 5;
  const position = new BufferAttribute(new Float32Array(MOST * 2 * wide * 3), 3).setUsage(DynamicDrawUsage);
  const ink = new BufferAttribute(new Float32Array(MOST * 2 * wide * 4), 4).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry().setAttribute('position', position).setAttribute('color', ink);
  const index: number[] = [];
  for (let i = 0; i < MOST - 1; i++) {
    for (let stripe = 0; stripe < 2; stripe++) {
      for (let j = 0; j < wide - 1; j++) {
        const a = (i * 2 + stripe) * wide + j;
        const b = a + wide * 2;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  geometry.setIndex(index);
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -5 });
  const object = new Mesh(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = ORDER;
  object.visible = false;
  const cold = new Color('#3a3148');
  const middle = new Color();
  const tint = new Color();
  let path: { x: number; z: number }[] = [];
  let age = Infinity;
  let drawing = false;

  function lay() {
    const { width, apart } = cfg('excitement.skid');
    path.forEach(({ x, z }, i) => {
      const from = path[Math.max(0, i - 1)] ?? { x, z };
      const to = path[Math.min(path.length - 1, i + 1)] ?? { x, z };
      const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      const [outX, outZ] = [(to.z - from.z) / long, -(to.x - from.x) / long];
      // Begins thin, as a shoe digs in, and ends in a point.
      const thick = Math.min(1, i / 3, (path.length - 1 - i) / 2 + 0.15);
      for (let stripe = 0; stripe < 2; stripe++) {
        const inner = (stripe - 0.5) * apart;
        [-1, -0.45, 0, 0.45, 1].forEach((side, j) => {
          const across = inner + (side * width * thick) / 2;
          const at = (i * 2 + stripe) * wide + j;
          position.setXYZ(at, x + outX * across, LIFT, z + outZ * across);
          const color = j === 2 ? middle : tint;
          ink.setXYZW(at, color.r, color.g, color.b, j === 0 || j === 4 ? 0 : 0.9);
        });
      }
    });
    geometry.setDrawRange(0, Math.max(0, path.length - 1) * 2 * (wide - 1) * 6);
    position.needsUpdate = ink.needsUpdate = true;
  }

  return {
    object,
    /** Seconds since it began: the oldest is used again. */
    get age() { return age; },
    /** `dull` is for where nothing bright may be. */
    start(color: string, dull: boolean) {
      path = [];
      age = 0;
      drawing = true;
      tint.copy(vivid(color)).lerp(cold, dull ? 0.8 : 0);
      middle.copy(tint).lerp(dull ? cold : WHITE, 0.6);
    },
    /** `at` is where the feet are, for as long as they skid. */
    draw(at: { x: number; y: number; z: number } | undefined, seconds: number) {
      if (age === Infinity) return;
      age += seconds;
      const { drawSeconds, seconds: stays, step, coolSeconds } = cfg('excitement.skid');
      drawing &&= at !== undefined && at.y < 0.05 && age < drawSeconds && path.length < MOST;
      const last = path.at(-1);
      const moved = last && at ? Math.hypot(at.x - last.x, at.z - last.z) : Infinity;
      // Put back in place for a kick-off.
      if (last && moved > 2) drawing = false;
      if (drawing && at && moved > step) {
        path.push({ x: at.x, z: at.z });
        lay();
      }
      object.visible = age < stays && path.length > 1;
      // From glowing to a mark on the floor.
      material.color.lerpColors(WHITE, COOLED, Math.min(1, age / coolSeconds));
      material.opacity = 0.85 * Math.min(1, (stays - age) / (stays * 0.6));
      if (age >= stays) age = Infinity;
    },
  };
}

/** Enough for a few people to skid at once. All made beforehand. */
export function createSkidMarks(many = 4) {
  const skids = Array.from({ length: many }, () => ({ mark: createSkid(), who: '' }));
  return {
    object: new Group().add(...skids.map(({ mark }) => mark.object)),
    start(who: string, color: string, dull: boolean) {
      const [oldest] = [...skids].sort((one, two) => two.mark.age - one.mark.age);
      if (!oldest) return;
      oldest.who = who;
      oldest.mark.start(color, dull);
    },
    draw(feet: (who: string) => { x: number; y: number; z: number } | undefined, seconds: number) {
      for (const { mark, who } of skids) mark.draw(feet(who), seconds);
    },
  };
}
