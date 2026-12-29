import { AdditiveBlending, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { glow, repeatable } from '../scenery/shared/build.ts';

/** A ball of little flat mirrors, each with a colour of its own. */
function mirrors(): BufferGeometry {
  const ball = new SphereGeometry(1, 22, 14).toNonIndexed();
  const random = repeatable(9);
  const at = ball.getAttribute('position');
  const colors: number[] = [];
  const ink = new Color();
  const INKS = ['#ffffff', '#d8ccff', '#8f7cff', '#ff9adf', '#7ad8ff', '#5a4ab8', '#b8a8ff'];
  for (let i = 0; i < at.count; i += 6) {
    ink.set(INKS[Math.floor(random(0, INKS.length))] ?? '#ffffff');
    for (let corner = 0; corner < 6; corner++) colors.push(ink.r, ink.g, ink.b);
  }
  return ball.setAttribute('color', new Float32BufferAttribute(colors.slice(0, at.count * 3), 3));
}

/** Comes down on its string and turns, with rays of light swinging round it. 0,0,0 is where it ends up. */
const mirrorBall: Effect = {
  label: 'Mirror ball',
  seconds: () => cfg('ending.effects.mirrorBall.seconds'),
  shownAt: 'goal',
  closeUp: 2.4,
  build() {
    const ball = new Mesh(mirrors(), new MeshBasicMaterial({ vertexColors: true }));
    const string = new Mesh(new CylinderGeometry(0.02, 0.02, 6, 5).translate(0, 3.5, 0), new MeshBasicMaterial({ color: '#c9bcff' }));
    const light = new Mesh(new PlaneGeometry(1, 1), glow('#d9c8ff', 0.55));
    // Rays that fade towards their ends, with colours in the points themselves.
    const inks = ['#ff4fd8', '#4fd8ff', '#ffe04a', '#8dff6a', '#b07bff', '#ff7a4a'];
    const position: number[] = [];
    const color: number[] = [];
    inks.forEach((each, i) => {
      const a = (i / inks.length) * Math.PI * 2;
      const { r, g, b } = new Color(each);
      const corner = (turn: number, far: number) => position.push(Math.cos(a + turn) * far, Math.sin(a + turn) * far, 0);
      corner(0, 0.9);
      corner(-0.09, 7);
      corner(0.09, 7);
      color.push(r, g, b, 0, 0, 0, 0, 0, 0);
    });
    const rays = new Mesh(
      new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setAttribute('color', new Float32BufferAttribute(color, 3)),
      new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.6 }),
    );
    rays.position.z = -0.4;
    light.position.z = -0.3;
    const whole = new Group().add(ball, string, light, rays);
    return {
      object: new Group().add(whole),
      start() {},
      draw(age) {
        const { size, dropSeconds, drop } = cfg('ending.effects.mirrorBall');
        const calm = isCalm();
        const down = calm ? 1 : MathUtils.smoothstep(age, 0, dropSeconds);
        whole.scale.setScalar(size);
        whole.position.y = (1 - down) * drop + (calm ? 0 : Math.sin(age * 1.7) * 0.02);
        ball.rotation.y = age * (calm ? 0.1 : 0.5);
        rays.rotation.z = age * (calm ? 0.03 : 0.22);
        rays.scale.setScalar(Math.max(0.01, down));
        light.scale.setScalar(5 * down + 0.01);
      },
    };
  },
};
export default mirrorBall;
