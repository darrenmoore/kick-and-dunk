import { Group, Mesh, SphereGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { footballPicture } from '../match/football.ts';
import { ballLine, ballMaterial } from './shared/ball_material.ts';
import { basketballPicture } from './shared/basketball.ts';
import { rollTurn } from './shared/roll.ts';

/** A football, or a `basketball`, as big as a car, rolling from side to side. It is under 0,0,0, where the feet of whoever runs on it are. */
const giantBall: Effect = {
  label: 'Giant ball',
  seconds: () => cfg('ending.effects.giantBall.seconds'),
  shownAt: 'goal',
  closeUp: 2.2,
  build() {
    const shape = new SphereGeometry(1, 48, 32);
    const [football, basketball] = [footballPicture(), basketballPicture()].map((picture) => {
      const made = new Mesh(shape, ballMaterial(picture));
      made.castShadow = true;
      return made;
    });
    const ball = new Group();
    if (football && basketball) ball.add(football, basketball);
    const line = new Mesh(shape, ballLine());
    line.scale.setScalar(1.018);
    const whole = new Group().add(ball, line);
    let way = 1;
    return {
      object: new Group().add(whole),
      start({ picture }) {
        // The second one goes the other way.
        way = picture === 'basketball' ? -1 : 1;
        if (football) football.visible = way > 0;
        if (basketball) basketball.visible = way < 0;
      },
      draw(age) {
        const { radius } = cfg('ending.effects.giantBall');
        whole.scale.setScalar(radius);
        whole.position.y = -radius;
        ball.rotation.set(0.35, 0, way * rollTurn(age));
      },
    };
  },
};
export default giantBall;
