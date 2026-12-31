import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { cfg } from '../../content/config.ts';
import { bestMoment, wildness } from '../../simulation/shot.ts';
import { isCalm } from '../library/lettering.ts';

/** Metres round the bar for its glow. */
const ROOM = 0.14;

/**
 * The bar that fills while a shot or a throw is being charged, leaning and glowing like the Hype bar, with a bright part where it is best to let go.
 * One flat shape that always faces the camera. Everything on it is worked out by the graphics card, so it is sharp on a TV and costs next to nothing.
 */
export function createPowerBar(order: number) {
  const uniforms = {
    size: { value: new Vector2() }, solid: { value: 1 }, charge: { value: 0 }, best: { value: new Vector2() },
    now: { value: 0 }, wild: { value: 0 },
    ink: { value: new Color() }, slot: { value: new Color() }, rim: { value: new Color() },
    cool: { value: new Color() }, hot: { value: new Color() }, tooHot: { value: new Color() }, green: { value: new Color() },
  };
  const object = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform vec2 size;
      varying vec2 at;
      void main() {
        at = position.xy * (size + ${(ROOM * 2).toFixed(2)});
        vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        middle.xy += at * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * middle;
      }`,
    fragmentShader: `
      uniform vec2 size, best;
      uniform float solid, charge, now, wild;
      uniform vec3 ink, slot, rim, cool, hot, tooHot, green;
      varying vec2 at;
      float box(vec2 p, vec2 half_, float round_) {
        vec2 d = abs(p) - half_ + round_;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - round_;
      }
      // 1 inside, 0 outside, and one pixel in between.
      float inside(float d) { float soft = max(fwidth(d), 0.0001); return 1.0 - smoothstep(-soft * 0.5, soft * 0.5, d); }
      void main() {
        vec2 p = vec2(at.x - at.y * 0.38, at.y);
        float plate = box(p, size * 0.5, size.y * 0.24);
        vec2 room = size * 0.5 - size.y * 0.19;
        float well = box(p, room, size.y * 0.1);
        float along = (p.x + room.x) / (room.x * 2.0);
        float high = p.y / room.y;

        vec3 edge = mix(mix(rim, green, now), tooHot, wild);
        vec3 color = mix(edge, ink, inside(plate + size.y * 0.075));
        float cover = inside(plate);

        // The empty part, with the best moment waiting in it.
        float isBest = step(best.x, along) * step(along, best.y);
        vec3 empty = mix(slot, green, isBest * 0.7);
        vec3 heat = mix(cool, hot, smoothstep(0.1, 0.95, along));
        heat = mix(mix(heat, green, max(isBest, now)), tooHot, wild);
        // Lighter above and darker below, like the letters.
        heat = mix(heat, vec3(1.0), 0.42 * smoothstep(0.15, 0.25, high)) * mix(0.82, 1.0, smoothstep(-0.95, -0.35, high));
        float filled = step(along, charge);
        vec3 inner = mix(empty, heat, filled);
        // Where it has got to.
        float tip = 1.0 - smoothstep(0.0, 0.028, abs(along - charge));
        inner = mix(inner, vec3(1.0), tip * 0.95);
        // Two thin lines round the best moment, so that it is a place and not only a colour.
        float line = min(abs(along - best.x), abs(along - best.y)) * room.x * 2.0;
        inner = mix(inner, mix(green, vec3(1.0), 0.65), (1.0 - smoothstep(0.008, 0.018, line)) * (1.0 - wild));
        color = mix(color, inner, inside(well));

        float glow = exp(-max(plate, 0.0) * mix(34.0, 17.0, now)) * mix(0.5, 0.95, max(now, wild));
        gl_FragColor = vec4(mix(edge, color, cover), max(cover, glow * (1.0 - smoothstep(${(ROOM * 0.6).toFixed(3)}, ${ROOM.toFixed(3)}, plate))) * solid);
        #include <colorspace_fragment>
      }`,
  }));
  object.renderOrder = order;
  object.frustumCulled = false;
  object.visible = false;
  let time = 0;

  return {
    object,
    fade(solid: number) { uniforms.solid.value = solid; },
    /** `wider` is how much wider the best moment is than usual. */
    show(charge: number, wider: number, seconds: number) {
      object.visible = charge > 0;
      time = charge > 0 ? time + seconds : 0;
      if (!object.visible) return;
      const look = cfg('game.cues.chargeBar');
      const { from, to } = bestMoment(wider);
      const wild = wildness(charge, wider);
      const isNow = charge >= from && wild === 0;
      const shakes = isCalm() ? 0 : look.shakes * wild;
      object.position.set(Math.sin(time * 71) * shakes, Math.sin(time * 53) * shakes, 0);
      object.scale.setScalar(isNow ? look.grows : 1);
      uniforms.size.value.set(look.width, look.height);
      uniforms.best.value.set(from, to);
      uniforms.charge.value = charge;
      uniforms.now.value = Number(isNow);
      uniforms.wild.value = wild > 0 ? 0.55 + 0.45 * wild : 0;
      for (const name of ['ink', 'slot', 'rim', 'cool', 'hot', 'tooHot', 'green'] as const) uniforms[name].value.set(look[name]);
    },
    dispose() {
      object.geometry.dispose();
      object.material.dispose();
    },
  };
}
