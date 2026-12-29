import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { behindBall } from './behind_ball.ts';

/** How a bunch of puffs is just now. */
export interface PuffsNow {
  age: number;
  /** How long each lives. They are eaten away from below instead of fading, as in a cartoon. */
  seconds: number;
  size: number;
  /** Turns the whole bunch round the middle, in radians a second at first. */
  whirl?: number;
}

/** One of them, before it sets off. */
export interface Puff {
  /** Metres a second, before the air slows it. */
  speed: Vector3;
  /** Where it begins. */
  from: Vector3;
  color: Color;
  /** Next to the others. */
  size: number;
  /** Seconds after the first. */
  late: number;
  /** For stars: how far it leans, in radians. */
  lean: number;
}

const SHAPES = {
  // A ball of dust, lit from the upper left in two steps like the players.
  cloud: `
    float edge(vec2 at) { return length(at) - 1.0; }
    float light(vec2 at) { return smoothstep(-0.12, 0.08, 0.42 - length(at - vec2(-0.3, 0.34)) * 0.5); }`,
  star: `
    float edge(vec2 at) {
      float angle = atan(at.x, at.y);
      float point = abs(mod(angle + 0.6283, 1.2566) - 0.6283) / 0.6283;
      return length(at) - mix(1.0, 0.5, pow(point, 0.8));
    }
    float light(vec2 at) { return smoothstep(-0.25, 0.1, at.y - at.x * 0.4); }`,
};

/**
 * Cartoon puffs with one dark line round the whole bunch, all in one draw. The lines are drawn first and the insides over them,
 * so only the outside of it is left. The ball and she are always in front. The graphics card works out where each one is.
 */
export function createPuffs(count: number, { shape = 'cloud', drag, rise = 0 }: { shape?: keyof typeof SHAPES; drag: number; rise?: number }) {
  const sheet = new PlaneGeometry(2, 2);
  const geometry = new InstancedBufferGeometry().setIndex(sheet.index).setAttribute('position', sheet.getAttribute('position'));
  geometry.instanceCount = count * 2;
  const list = (size: number) => new InstancedBufferAttribute(new Float32Array(count * 2 * size), size);
  const [way, from, ink, own] = [list(3), list(3), list(3), list(4)];
  geometry.setAttribute('way', way).setAttribute('from', from).setAttribute('ink', ink).setAttribute('own', own);
  const uniforms = {
    age: { value: 0 }, seconds: { value: 1 }, size: { value: 0 }, drag: { value: drag }, rise: { value: rise }, whirl: { value: 0 },
  };
  const object = behindBall(new Mesh(geometry, new ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float age, seconds, size, drag, rise, whirl;
      attribute vec3 way, from, ink;
      attribute vec4 own;
      varying vec2 at;
      varying vec4 color;
      varying float eaten;
      void main() {
        float since = age - own.y;
        float share = clamp(since / max(0.01, seconds - own.y), 0.0, 1.0);
        float slowed = (1.0 - exp(-drag * max(0.0, since))) / drag;
        vec3 middle = from + way * slowed + vec3(0.0, rise * share * share, 0.0);
        float turned = whirl * slowed;
        middle.xz = mat2(cos(turned), -sin(turned), sin(turned), cos(turned)) * middle.xz;
        // Nearly full size at once, so that it answers on the very next picture.
        float big = size * own.x * mix(0.6, 1.0, min(1.0, since * 14.0)) * (1.0 - 0.45 * smoothstep(0.4, 1.0, share));
        eaten = clamp((share - 0.4 - fract(own.x * 7.0) * 0.1) / 0.5, 0.0, 1.0);
        if (since < 0.0) big = 0.0;
        middle.y = max(middle.y, big * 0.55);
        at = position.xy * 1.15;
        float lean = own.z * (1.0 + share);
        vec2 corner = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * position.xy * 1.15;
        // The line sticks out by the same amount round big ones and small ones.
        float line = min(0.035, big * 0.3);
        vec4 seen = modelViewMatrix * vec4(middle, 1.0);
        seen.xy += corner * (big + own.w * line);
        gl_Position = projectionMatrix * seen;
        // As near as its front, or the ground would cut off the bottom of it.
        vec4 front = projectionMatrix * (seen + vec4(0.0, 0.0, big * 1.6, 0.0));
        gl_Position.z = front.z / front.w * gl_Position.w;
        color = vec4(ink, own.w);
      }`,
    fragmentShader: `
      varying vec2 at;
      varying vec4 color;
      varying float eaten;
      ${SHAPES[shape]}
      void main() {
        float out1 = edge(at);
        float cover = 1.0 - smoothstep(-fwidth(out1), 0.0, out1);
        if (cover <= 0.0 || length(at - vec2(0.5, -0.6)) < eaten * 2.2 - 0.25) discard;
        vec3 lit = mix(color.rgb * vec3(0.62, 0.58, 0.72), color.rgb, light(at));
        gl_FragColor = vec4(mix(lit, vec3(0.018, 0.012, 0.04), color.a), cover * mix(1.0, 0.75, color.a));
        #include <colorspace_fragment>
      }`,
  })));
  object.frustumCulled = false;
  const puff: Puff = { speed: new Vector3(), from: new Vector3(), color: new Color(), size: 1, late: 0, lean: 0 };

  return {
    object,
    /** Sends them all off again. `choose` fills in puff `i`; whatever it leaves alone starts out plain. */
    start(choose: (i: number, puff: Puff) => void): void {
      for (let i = 0; i < count; i++) {
        puff.from.set(0, 0, 0);
        Object.assign(puff, { size: 1, late: 0, lean: 0 });
        choose(i, puff);
        for (const line of [1, 0]) {
          const place = line ? i : count + i;
          way.setXYZ(place, puff.speed.x, puff.speed.y, puff.speed.z);
          from.setXYZ(place, puff.from.x, puff.from.y, puff.from.z);
          ink.setXYZ(place, puff.color.r, puff.color.g, puff.color.b);
          own.setXYZW(place, puff.size, puff.late, puff.lean, line);
        }
      }
      way.needsUpdate = from.needsUpdate = ink.needsUpdate = own.needsUpdate = true;
    },
    draw({ age, seconds, size, whirl = 0 }: PuffsNow): void {
      object.visible = age < seconds;
      uniforms.age.value = age;
      uniforms.seconds.value = seconds;
      uniforms.size.value = size;
      uniforms.whirl.value = whirl;
    },
  };
}
