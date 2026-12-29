import { BackSide, Group, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { joined, toon } from '../scenery/shared/build.ts';
import { BALLOONS, balloon } from './shared/balloon.ts';

/** Which way each goes from the hand, how long its string is, and how big it is. The first is in the team's colour. */
const BUNCH = [
  [0, 0.1, 0.62, 0.42], [-0.34, 0.05, 0.5, 0.36], [0.34, 0.02, 0.52, 0.37], [-0.18, -0.3, 0.78, 0.36], [0.2, -0.28, 0.76, 0.35], [-0.55, -0.2, 0.36, 0.31], [0.56, -0.2, 0.36, 0.32],
] as const;
const UP = new Vector3(0, 1, 0);

/** A bunch of balloons big enough to lift somebody, held at 0,0,0. */
const balloonBunch: Effect = {
  label: 'Bunch of balloons',
  seconds: () => cfg('ending.effects.balloonBunch.seconds'),
  shownAt: 'ball',
  closeUp: 1.5,
  build({ random }) {
    const first = Math.floor(random() * BALLOONS.length);
    const parts = BUNCH.map(([x, z, string, size], i) => balloon(string / size, BALLOONS[(first + i) % BALLOONS.length])
      .scale(size, size, size).translate(0, string, 0)
      .applyQuaternion(new Quaternion().setFromUnitVectors(UP, new Vector3(x, 0.8, z).normalize())));
    const whole = joined(parts);
    const bunch = new Group().add(new Mesh(whole, toon()), new Mesh(whole.clone().scale(1.03, 1.02, 1.03), new MeshBasicMaterial({ color: '#1a1230', side: BackSide })));
    const sway = random() * 6;
    return {
      object: new Group().add(bunch),
      start() {},
      draw(age) {
        const { size, pumpSeconds } = cfg('ending.effects.balloonBunch');
        const blown = MathUtils.clamp(age / pumpSeconds, 0, 1);
        const calm = isCalm();
        bunch.scale.setScalar(Math.max(0.01, size * (calm ? blown : blown + Math.sin(blown * Math.PI) * 0.18)));
        bunch.rotation.set(Math.sin(age * 1.1 + sway) * 0.05, 0, calm ? 0 : Math.sin(age * 1.6 + sway) * 0.08);
      },
    };
  },
};
export default balloonBunch;
