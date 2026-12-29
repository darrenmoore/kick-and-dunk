import { Material, type Mesh, type Points, Vector3, Vector4 } from 'three';

/** After the marks on the ground, and before what floats over everybody's head. */
const ORDER = 1;
/** As many balls as there can be at once. */
const MOST = 3;
/** With the dark line round it. */
const ROOM = 1.2;

/** Where the balls are now, in the world. */
let balls: readonly Vector3[] = [];
let wide = 0;

/** Call it for every picture, before anything is drawn. */
export function keepClear(at: readonly Vector3[], radius: number): void {
  balls = at;
  wide = radius * ROOM;
}

const middle = new Vector3();
const edge = new Vector3();
const across = new Vector3();
const view = new Vector4();

/**
 * The ball always shows through something see-through, such as a cloud of dust, wherever the two are: a hole just as big as the
 * ball is left in it. The pitch is drawn after everything solid, so drawing the dust before the ball does not work.
 */
export function behindBall<T extends Mesh | Points>(object: T): T {
  const { material, onBeforeRender } = object;
  if (!(material instanceof Material)) throw new Error('This needs one material');
  // Each a place in the picture and how wide the ball is there, in dots.
  const seen = { value: Array.from({ length: MOST }, () => new Vector3()) };
  material.transparent = true;
  material.depthWrite = false;
  object.renderOrder = ORDER;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ballSeen = seen;
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `
      uniform vec3 ballSeen[${MOST}];
      void main() {
        for (int i = 0; i < ${MOST}; i++) if (distance(gl_FragCoord.xy, ballSeen[i].xy) < ballSeen[i].z) discard;`);
  };
  object.onBeforeRender = (renderer, scene, camera, ...rest) => {
    onBeforeRender.call(object, renderer, scene, camera, ...rest);
    renderer.getCurrentViewport(view);
    across.setFromMatrixColumn(camera.matrixWorld, 0);
    seen.value.forEach((dot, i) => {
      const ball = balls[i];
      if (!ball) return void dot.set(0, 0, 0);
      middle.copy(ball).project(camera);
      edge.copy(ball).addScaledVector(across, wide).project(camera);
      dot.set(view.x + ((middle.x + 1) / 2) * view.z, view.y + ((middle.y + 1) / 2) * view.w, ((edge.x - middle.x) / 2) * view.z);
    });
  };
  return object;
}
