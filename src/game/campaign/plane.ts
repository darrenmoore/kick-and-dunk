import {
  BackSide, CanvasTexture, Color, DynamicDrawUsage, FrontSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, RepeatWrapping,
  SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { disposeAll } from '../../presentation/arena/dispose.ts';
import { css, joined, mix, painted, toon } from '../../presentation/scenery/shared/build.ts';
import { ball, box, cone, post } from './blocks.ts';

const PUFFS = 34;
const PUFF_EVERY = 0.032;
const PUFF_SECONDS = 1.05;

/** Her team's plane, short and round, in the colour of their shirts. It looks towards +Z. */
function build(color: string) {
  const light = css(mix(color, '#ffffff', 0.55));
  const body = joined([
    ball(0.3, color, { deep: 1.75, high: 0.95 }), ball(0.285, '#ffffff', { deep: 1.72, high: 0.8, y: -0.075 }),
    ball(0.17, '#8fe6ff', { y: 0.2, z: 0.16, deep: 1.25 }), post(0.15, 0.12, '#ffd23f', { tip: Math.PI / 2, z: 0.44 }),
    ball(0.13, color, { x: 0.68, y: -0.02, z: 0.06, deep: 1.5, high: 0.4 }), ball(0.13, color, { x: -0.68, y: -0.02, z: 0.06, deep: 1.5, high: 0.4 }),
    box(1.36, 0.06, 0.34, light, { y: -0.05, z: 0.05 }), box(0.62, 0.05, 0.2, light, { y: 0.06, z: -0.46 }),
    box(0.06, 0.32, 0.22, '#ffd23f', { y: 0.1, z: -0.48 }),
    // Two balls painted on, because of what they fly for.
    ball(0.09, '#ff8a2b', { x: 0.27, y: 0.02, z: -0.08, wide: 0.35 }), ball(0.09, '#ff8a2b', { x: -0.27, y: 0.02, z: -0.08, wide: 0.35 }),
  ]);
  const paint = toon();
  const plane = new Mesh(body, paint);
  plane.castShadow = true;
  const propeller = new Mesh(joined([box(0.07, 0.62, 0.03, '#ffffff', { y: -0.31 }), box(0.62, 0.07, 0.03, '#ffffff', { y: -0.035 }), cone(0.07, 0.14, '#ff5a4d', { tip: Math.PI / 2, sides: 10 })]), paint);
  propeller.position.z = 0.6;
  return { group: new Group().add(plane, propeller), propeller };
}

/** Behind the plane, in the units of the globe. */
const BANNER = { from: 0.95, long: 3.5, high: 0.62, parts: 28, apart: 0.05, words: 'World Champions!' };

/** The gold banner that a champion's plane pulls. It goes wherever the plane has been, and waves a little. */
function createBanner() {
  const pen = Object.assign(document.createElement('canvas'), { width: 1024, height: 180 }).getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the banner');
  const { width, height } = pen.canvas;
  pen.fillStyle = '#ff3fa4';
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = '#ffd23f';
  pen.fillRect(0, 20, width, height - 40);
  pen.fillStyle = '#4a1fa8';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = "italic 900 112px 'Exo 2', 'Trebuchet MS', sans-serif";
  pen.fillText(BANNER.words, width / 2, height / 2 + 6, width - 60);
  const picture = () => {
    const map = new CanvasTexture(pen.canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  };
  const front = picture();
  // Seen from behind, the words would be the wrong way round.
  const back = picture();
  back.wrapS = RepeatWrapping;
  back.repeat.x = -1;
  const cloth = new PlaneGeometry(1, 1, BANNER.parts, 1);
  const at = cloth.getAttribute('position');
  if ('setUsage' in at) at.setUsage(DynamicDrawUsage);
  const object = new Group().add(...([[FrontSide, front], [BackSide, back]] as const).map(([side, map]) => Object.assign(new Mesh(cloth, new MeshBasicMaterial({ side, map })), { frustumCulled: false })));

  /** Where the plane was, the latest first. */
  const been: Vector3[] = [];
  const [spot, up, along, aside] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  let age = 0;
  return {
    object,
    move(plane: Vector3, ahead: Vector3, seconds: number) {
      age += seconds;
      const most = Math.ceil((BANNER.from + BANNER.long) / BANNER.apart) + 2;
      if (!been.length) for (let i = 0; i < most; i++) been.push(plane.clone().addScaledVector(ahead, -i * BANNER.apart));
      const last = been[0];
      if (last) {
        const went = plane.distanceTo(last);
        // As many as she flew over, or a slow computer would have a short banner.
        for (let i = 1; i <= Math.min(most, Math.floor(went / BANNER.apart)); i++) been.unshift(last.clone().lerp(plane, (i * BANNER.apart) / went));
        been.length = Math.min(been.length, most);
      }
      for (let i = 0; i <= BANNER.parts; i++) {
        const share = i / BANNER.parts;
        const nth = (BANNER.from + share * BANNER.long) / BANNER.apart;
        const [near, far] = [been[Math.floor(nth)] ?? plane, been[Math.floor(nth) + 1] ?? been.at(-1) ?? plane];
        spot.copy(near).lerp(far, nth % 1);
        up.copy(spot).normalize();
        along.copy(near).sub(far).normalize();
        aside.copy(up).cross(along).multiplyScalar(Math.sin(share * 9 - age * 6) * 0.09 * share);
        spot.add(aside);
        // The first row is the upper edge.
        at.setXYZ(i, spot.x + up.x * BANNER.high / 2, spot.y + up.y * BANNER.high / 2, spot.z + up.z * BANNER.high / 2);
        at.setXYZ(i + BANNER.parts + 1, spot.x - up.x * BANNER.high / 2, spot.y - up.y * BANNER.high / 2, spot.z - up.z * BANNER.high / 2);
      }
      at.needsUpdate = true;
    },
  };
}

export function createPlane(color: string, { champion = false } = {}) {
  const { group, propeller } = build(color);
  group.scale.setScalar(1.12);
  const trail = new InstancedMesh(painted(new SphereGeometry(0.13, 8, 6), '#ffffff'), new MeshBasicMaterial({ transparent: true, opacity: 0.85 }), PUFFS);
  trail.frustumCulled = false;
  const puffs = Array.from({ length: PUFFS }, () => ({ at: new Vector3(), age: Infinity }));
  const tints = [new Color('#ffffff'), new Color('#9be8ff'), new Color('#ffb0e4')];
  puffs.forEach((_, i) => trail.setColorAt(i, tints[i % tints.length] ?? new Color()));
  const banner = champion ? createBanner() : undefined;
  const object = new Group().add(group, trail, ...(banner ? [banner.object] : []));

  let isPlaced = false;
  let sincePuff = 0;
  let nextPuff = 0;
  let lean = 0;
  const [was, ahead, up, across, before] = [new Vector3(), new Vector3(0, 0, 1), new Vector3(), new Vector3(), new Vector3(0, 0, 1)];
  const [basis, turn, matrix] = [new Matrix4(), new Quaternion(), new Matrix4()];

  return {
    object,
    /** Follows a point round the middle of the world, nose first. `eager` is how closely. */
    move(to: Vector3, seconds: number, eager: number) {
      const { position } = group;
      if (!isPlaced) position.copy(to);
      was.copy(position);
      position.lerp(to, 1 - Math.exp(-seconds * eager));
      if (!isPlaced) {
        // Along the ground, whichever way that is.
        ahead.copy(to).cross(new Vector3(0, 1, 0)).normalize();
        isPlaced = true;
      }
      const went = position.distanceTo(was);
      up.copy(position).normalize();
      if (went > 1e-4) {
        before.copy(ahead);
        ahead.lerp(position.clone().sub(was).normalize(), 1 - Math.exp(-seconds * 9)).normalize();
        across.copy(up).cross(ahead).normalize();
        const turning = seconds > 0 ? before.sub(ahead).dot(across) / seconds : 0;
        lean = MathUtils.lerp(lean, MathUtils.clamp(turning * 0.55, -0.75, 0.75), 1 - Math.exp(-seconds * 5));
      }
      across.copy(up).cross(ahead).normalize();
      basis.makeBasis(across, before.copy(ahead).cross(across), ahead);
      group.quaternion.setFromRotationMatrix(basis).multiply(turn.setFromAxisAngle(new Vector3(0, 0, 1), lean));
      propeller.rotation.z += seconds * 24;
      banner?.move(position, ahead, seconds);

      sincePuff += seconds;
      if (sincePuff > PUFF_EVERY) {
        sincePuff = 0;
        const puff = puffs[nextPuff];
        nextPuff = (nextPuff + 1) % PUFFS;
        // Only behind a plane that is going somewhere.
        if (puff && seconds > 0 && went / seconds > 3.4) {
          puff.at.copy(position).addScaledVector(ahead, -0.75);
          puff.age = 0;
        }
      }
      puffs.forEach((puff, i) => {
        puff.age += seconds;
        const share = puff.age / PUFF_SECONDS;
        const size = share < 1 ? Math.min(1, share * 6 + 0.4) * (1 - share) * 1.5 : 0;
        trail.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(puff.at));
      });
      trail.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeAll(object),
  };
}
