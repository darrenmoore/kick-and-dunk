import {
  BufferAttribute, BufferGeometry, type Camera, Color, DoubleSide, DynamicDrawUsage, Mesh,
  MeshBasicMaterial, Vector3,
} from 'three';
import { vivid } from '../effects/shared/sparks.ts';

/** Pictures it remembers. More than the longest trail needs on a fast screen. */
const MOST = 48;
/** Further than any ball flies between two pictures, in metres. */
const JUMP = 2.5;

/** Seconds until it is at its full width, and points at the far end that run out to nothing. Without these both ends are cut off square. */
const WIDENS = 0.05;
const TAIL = 3;

/** How long a trail lasts and how wide and bright it is where it starts. */
export interface TrailLook {
  seconds: number;
  width: number;
  brightness: number;
  /** What its colour turns into close behind the ball. White without it, which makes orange look pink. */
  hot?: string;
}

/** The streak of light behind something fast. It always lies flat to the camera, and what it follows stays in front. */
export function createTrail() {
  const position = new BufferAttribute(new Float32Array(MOST * 2 * 3), 3).setUsage(DynamicDrawUsage);
  const light = new BufferAttribute(new Float32Array(MOST * 2 * 4), 4).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry().setAttribute('position', position).setAttribute('color', light);
  geometry.setIndex(Array.from({ length: MOST - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((corner) => i * 2 + corner)).flat());
  const object = new Mesh(geometry, new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide,
  }));
  object.frustumCulled = false;

  /** Newest first. `glow` is how brightly it began there, from 0 to 1. */
  let past: { at: Vector3; age: number; glow: number }[] = [];
  const along = new Vector3();
  const across = new Vector3();
  const toCamera = new Vector3();
  const tint = new Color();
  const shade = new Color();
  const end = new Color();

  return {
    object,
    /** `glow` from 0 to 1 is how much of it there should be from here on. */
    draw(at: { x: number; y: number; z: number }, glow: number, color: string, camera: Camera, seconds: number, look: TrailLook) {
      const { seconds: length, width, brightness } = look;
      for (const each of past) each.age += seconds;
      past = past.filter(({ age }) => age < length).slice(0, MOST - 1);
      const last = past[0]?.at;
      // Put back in the middle after a score. It did not fly there.
      if (last && Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) > JUMP) past = [];
      if (seconds > 0) past.unshift({ at: new Vector3(at.x, at.y, at.z), age: 0, glow });
      object.visible = past.length > 1 && past.some((each) => each.glow > 0);
      if (!object.visible) return;

      tint.copy(vivid(color));
      end.set(look.hot ?? '#ffffff');
      past.forEach((here, i) => {
        const left = 1 - here.age / length;
        const newer = past[i - 1] ?? here;
        const older = past[i + 1] ?? here;
        along.subVectors(newer.at, older.at);
        across.crossVectors(along, toCamera.subVectors(camera.position, here.at)).normalize()
          .multiplyScalar((width / 2) * left * (0.4 + 0.6 * Math.min(1, here.age / WIDENS)) * Math.min(1, (past.length - 1 - i) / TAIL));
        position.setXYZ(i * 2, here.at.x + across.x, here.at.y + across.y, here.at.z + across.z);
        position.setXYZ(i * 2 + 1, here.at.x - across.x, here.at.y - across.y, here.at.z - across.z);
        shade.copy(tint).lerp(end, 0.6 * left ** 5);
        for (const side of [0, 1]) light.setXYZW(i * 2 + side, shade.r, shade.g, shade.b, brightness * here.glow * left ** 0.7);
      });
      geometry.setDrawRange(0, (past.length - 1) * 6);
      position.needsUpdate = light.needsUpdate = true;
    },
  };
}
export type Trail = ReturnType<typeof createTrail>;
