import { BackSide, Group, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { drawn, joined, mix, painted, toon } from '../scenery/shared/build.ts';
import { createStreaks } from './shared/streaks.ts';

/** The puffs it is made of: where, and how big. */
const PUFFS = [[0, 0.02, 0, 0.27], [-0.3, -0.05, 0, 0.2], [0.31, -0.04, 0, 0.21], [-0.14, 0.15, -0.05, 0.2], [0.17, 0.17, -0.05, 0.18], [-0.5, -0.1, 0, 0.12], [0.5, -0.1, 0, 0.13]] as const;
const LINE = 0.024;
const ARRIVES = 0.45, LEAVES = 0.9;

const puffs = (more: number, color: (y: number) => string) => {
  const parts = PUFFS.map(([x, y, z, r]) => painted(new IcosahedronGeometry(r + more, 4).scale(1, 0.88, 0.8).translate(x, y, z), '#ffffff'));
  const whole = joined(parts);
  const at = whole.getAttribute('position');
  const ink = whole.getAttribute('color');
  for (let i = 0; i < at.count; i++) {
    const { r, g, b } = mix('#7d86c4', color(at.getY(i)), MathUtils.smoothstep(at.getY(i), -0.2, 0.15));
    ink.setXYZ(i, r, g, b);
  }
  return whole;
};

/** Grumpy, so that it is the cloud that is in a mood and not the game with her. */
const face = () => drawn(256, 128, (pen) => {
  pen.strokeStyle = pen.fillStyle = '#2a2458';
  pen.lineCap = 'round';
  pen.lineWidth = 9;
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(128 + side * 44, 62, 10, 14, 0, 0, Math.PI * 2);
    pen.fill();
    pen.beginPath();
    pen.moveTo(128 + side * 22, 40);
    pen.lineTo(128 + side * 62, 26);
    pen.stroke();
  }
  pen.beginPath();
  pen.arc(128, 116, 20, Math.PI * 1.15, Math.PI * 1.85);
  pen.stroke();
});

/** A little cloud that hangs over somebody and rains on them, until it has had enough. 0,0,0 is the ground under it. */
const rainCloud: Effect = {
  label: 'Rain cloud',
  seconds: () => cfg('effects.rainCloud.seconds'),
  shownAt: 'ball',
  closeUp: 1.6,
  build({ random }) {
    const { drops, hangs } = cfg('effects.rainCloud');
    const outline = puffs(LINE, () => '#ffffff');
    const cloud = new Group().add(
      new Mesh(puffs(0, () => '#f4f6ff'), toon()),
      new Mesh(outline, new MeshBasicMaterial({ color: '#1d1746', side: BackSide })),
      new Mesh(new PlaneGeometry(0.46, 0.23).translate(0, -0.01, 0.235), new MeshBasicMaterial({ map: face(), transparent: true, depthWrite: false })),
    );
    const streaks = createStreaks(drops, { across: 0.85, deep: 0.35, high: hangs - 0.12 }, random);
    const at = new Vector3();
    return {
      object: new Group().add(cloud, streaks.object),
      start() {},
      draw(age) {
        const { seconds, size, hangs: high, speed, length, width, cover } = cfg('effects.rainCloud');
        const left = seconds - age;
        const here = MathUtils.clamp(age / ARRIVES, 0, 1);
        const gone = MathUtils.smoothstep(LEAVES - left, 0, LEAVES);
        const still = isCalm();
        // Plops into place, a bit too big at first, and drifts off to the side when it goes.
        const pop = still ? here : here + Math.sin(here * Math.PI) * 0.25;
        cloud.scale.setScalar(Math.max(0.001, size * pop * (1 - gone)));
        cloud.position.copy(at.set(gone * 0.9, high + gone * 0.5 + (still ? 0 : Math.sin(age * 2.1) * 0.03), 0));
        cloud.rotation.z = still ? 0 : Math.sin(age * 1.3) * 0.05;
        streaks.draw({ age, speed, length, width, cover: cover * MathUtils.clamp(Math.min((age - ARRIVES) / 0.3, (left - LEAVES) / 0.4), 0, 1) });
      },
    };
  },
};
export default rainCloud;
