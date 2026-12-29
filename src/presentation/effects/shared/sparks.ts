import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three';
import { drawn } from '../../scenery/shared/build.ts';
import { once } from './once.ts';

/** How many dots follow each spark, and how far behind each other in seconds. */
const TAIL = 6;
const TAIL_GAP = 0.019;

const dot = once(() => drawn(64, 64, (pen) => {
  const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, amount] of [[0, 1], [0.42, 1], [0.55, 0.35], [0.8, 0.08], [1, 0]] as const) {
    light.addColorStop(at, `rgb(255 255 255 / ${amount})`);
  }
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
}));

/** How a bunch of sparks is just now. The same for all of them. */
export interface SparksNow {
  /** Seconds since they set off. Nothing shows before 0. */
  age: number;
  /** How wide each one is, in metres. */
  size: number;
  /** From 0 to 1. */
  brightness: number;
  /** From 0 to 1, how much each one glitters, at its own moment, so that the whole of it never flashes. */
  sparkle?: number;
}

/**
 * Glowing sparks with tails, all in one draw. They fly out from 0,0,0, slowed by the air (`drag`) and pulled down
 * (`fall`). The graphics card works out where each one is, so a sky full of them takes the script no time.
 */
export function createSparks(count: number, { drag, fall }: { drag: number; fall: number }) {
  const dots = count * TAIL;
  const way = new BufferAttribute(new Float32Array(dots * 3), 3);
  const ink = new BufferAttribute(new Float32Array(dots * 3), 3);
  const uniforms = {
    map: { value: dot() }, age: { value: 0 }, size: { value: 0 }, brightness: { value: 0 }, sparkle: { value: 0 },
    drag: { value: drag }, fall: { value: fall }, dotsHigh: { value: 1 },
  };
  // Not added light, which turns every colour to pale green over the grass.
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float age, size, brightness, sparkle, drag, fall, dotsHigh;
      attribute vec3 ink;
      varying vec4 light;
      void main() {
        float follows = mod(float(gl_VertexID), ${TAIL}.0);
        float then = age - follows * ${TAIL_GAP};
        float since = max(0.0, then);
        vec3 at = position * (1.0 - exp(-drag * since)) / drag;
        at.y -= fall * since * since / 2.0;
        float front = 1.0 - follows / ${TAIL}.0;
        float own = float(gl_VertexID / ${TAIL}) * 2.4;
        float glitter = 1.0 - sparkle * (0.4 - 0.4 * sin(age * 26.0 + own));
        // White hot at the front, its own colour behind.
        light = vec4(mix(ink, vec3(1.0), 0.2 * pow(front, 8.0)), then < 0.0 ? 0.0 : brightness * glitter * pow(front, 1.3));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
        gl_PointSize = size * dotsHigh * projectionMatrix[1][1] / gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec4 light;
      void main() {
        gl_FragColor = light * vec4(1.0, 1.0, 1.0, texture2D(map, gl_PointCoord).a);
        #include <colorspace_fragment>
      }`,
  });
  const object = new Points(new BufferGeometry().setAttribute('position', way).setAttribute('ink', ink), material);
  object.frustumCulled = false;
  object.onBeforeRender = (renderer) => void (uniforms.dotsHigh.value = renderer.domElement.height / 2);
  const speed = new Vector3();
  const color = new Color();

  return {
    object,
    /** Sends every spark off again. `choose` gives spark `i` its first speed and its colour. */
    start(choose: (i: number, speed: Vector3, color: Color) => void): void {
      for (let i = 0; i < count; i++) {
        choose(i, speed, color);
        for (let t = 0; t < TAIL; t++) {
          way.setXYZ(i * TAIL + t, speed.x, speed.y, speed.z);
          ink.setXYZ(i * TAIL + t, color.r, color.g, color.b);
        }
      }
      way.needsUpdate = ink.needsUpdate = true;
    },
    draw({ age, size, brightness, sparkle = 0 }: SparksNow): void {
      object.visible = age >= 0 && brightness > 0;
      uniforms.age.value = age;
      uniforms.size.value = size;
      uniforms.brightness.value = brightness;
      uniforms.sparkle.value = sparkle;
    },
  };
}

/** The same colour at its brightest. Mixing in white instead would turn a team's blue grey. */
export function vivid(color: string): Color {
  const { h, s, l } = new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
  return new Color().setHSL(h, s < 0.15 ? s : 1, Math.max(l, 0.58), SRGBColorSpace);
}
