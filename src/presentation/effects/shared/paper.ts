import { Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

/** Where paper comes to rest: above the pitch lines and the marks under players. */
const FLOOR = 0.03;
/** How fast paper loses its first speed. Higher is a sharper pop. */
const DRAG = 2.6;
/** Seconds it takes to shrink away at the end. */
const GOES = 0.5;

/** One piece of paper. The same object is handed over for every piece, so read it at once. */
export interface Piece {
  from: Vector3;
  speed: Vector3;
  color: Color;
  /** Metres a second, once it is only drifting. */
  fall: number;
  size: number;
  /** Seconds before it sets off. */
  wait: number;
}

/**
 * Confetti: paper that pops up, turns over and over on its way down, and lies there for a moment. Solid, so that the
 * ball knows it is behind something and shows through. The graphics card moves it, so there can be hundreds.
 */
export function createPaper(count: number, random: () => number) {
  const sheet = new PlaneGeometry(1, 0.55);
  const geometry = new InstancedBufferGeometry().setIndex(sheet.index).setAttribute('position', sheet.getAttribute('position'));
  geometry.instanceCount = count;
  const own = (name: string, size: number) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(count * size), size);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const [from, speed, ink, turning, drift] = [own('start', 3), own('speed', 3), own('ink', 3), own('turning', 3), own('drift', 4)];
  const uniforms = { age: { value: 0 }, seconds: { value: 1 } };
  const object = new Mesh(geometry, new ShaderMaterial({
    uniforms, side: DoubleSide,
    vertexShader: `
      uniform float age, seconds;
      attribute vec3 start, speed, ink, turning;
      // How fast it falls, its size, when it sets off, and where in its swing it begins.
      attribute vec4 drift;
      varying vec3 shade;
      vec3 turned(vec3 p, vec3 by) {
        vec3 s = sin(by), c = cos(by);
        p = vec3(p.x, c.x * p.y - s.x * p.z, s.x * p.y + c.x * p.z);
        p = vec3(c.y * p.x + s.y * p.z, p.y, c.y * p.z - s.y * p.x);
        return vec3(c.z * p.x - s.z * p.y, s.z * p.x + c.z * p.y, p.z);
      }
      void main() {
        float since = max(0.0, age - drift.z);
        float carried = (1.0 - exp(-${DRAG} * since)) / ${DRAG};
        vec3 at = start + speed * carried;
        at.y -= drift.x * (since - carried);
        at.x += sin(since * 3.0 + drift.w) * 0.2 * min(1.0, since);
        vec3 by = at.y > ${FLOOR} ? turning * since : vec3(-1.5708, 0.0, drift.w);
        at.y = max(${FLOOR}, at.y);
        float size = age > drift.z ? drift.y * clamp((seconds - age) / ${GOES}, 0.0, 1.0) : 0.0;
        // Brighter as it turns to the light, which is what makes paper twinkle.
        shade = ink * (0.72 + 0.4 * abs(turned(vec3(0.0, 0.0, 1.0), by).y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + turned(position * size, by), 1.0);
      }`,
    fragmentShader: `
      varying vec3 shade;
      void main() {
        gl_FragColor = vec4(shade, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  object.frustumCulled = false;
  const piece: Piece = { from: new Vector3(), speed: new Vector3(), color: new Color(), fall: 1, size: 1, wait: 0 };
  const either = (most: number) => (random() * 2 - 1) * most;

  return {
    object,
    /** Throws all of it again. `choose` fills in piece `i`. */
    start(choose: (i: number, piece: Piece) => void): void {
      for (let i = 0; i < count; i++) {
        choose(i, piece);
        from.setXYZ(i, piece.from.x, piece.from.y, piece.from.z);
        speed.setXYZ(i, piece.speed.x, piece.speed.y, piece.speed.z);
        ink.setXYZ(i, piece.color.r, piece.color.g, piece.color.b);
        turning.setXYZ(i, either(9), either(5), either(9));
        drift.setXYZW(i, piece.fall, piece.size, piece.wait, random() * Math.PI * 2);
      }
      for (const each of [from, speed, ink, turning, drift]) each.needsUpdate = true;
    },
    draw(age: number, seconds: number): void {
      uniforms.age.value = age;
      uniforms.seconds.value = seconds;
    },
  };
}
