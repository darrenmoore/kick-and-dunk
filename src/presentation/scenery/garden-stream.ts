import { Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop, farSide } from './shared/backdrop.ts';
import { blossomInks, NEAREST_FIRST, puff } from './shared/blossom.ts';
import { css, drawn, mix, repeatable } from './shared/build.ts';

const WIDTH = 2048;
const HEIGHT = 512;
/** Metres of ground that one picture covers, from side to side and back from the fence. */
const COVERS = 24;
const DEEP = 6;
/** Where the stream turns from behind to in front, so that a bridge can cross it there. */
export const BEND = 4.9;

/** Metres behind the fence: near it in the middle, further back at both sides. */
const stream = (x: number) => 2.95 + 0.72 * Math.tanh((Math.abs(x) - BEND) * 1.5) + 0.07 * Math.sin(x * 2.2);

/** The ground behind the fence: a bank of flowers and a stream that glitters. */
export default definePiece({
  label: 'Garden and stream',
  settings: {
    grass: { kind: 'color', label: 'Grass', default: '#8fce63' },
    water: { kind: 'color', label: 'Water', default: '#39a7e8' },
    stones: { kind: 'color', label: 'Stones', default: '#b9b4c4' },
    blossom: { kind: 'color', label: 'Petals', default: '#ffb3d2' },
    front: { kind: 'color', label: 'Grass at the fence, like the floor', default: '#5fa04a' },
  },
  build({ arena, settings, quality }) {
    const map = drawn(WIDTH, HEIGHT, (pen) => {
      const random = repeatable(13);
      pen.setTransform(WIDTH / COVERS, 0, 0, HEIGHT / DEEP, WIDTH / 2, 0);
      // From here on both are metres, x from the middle and y back from the fence. The top of the picture is nearest.
      const lawn = pen.createLinearGradient(0, 1, 0, 4.5);
      lawn.addColorStop(0, css(mix(settings.grass, '#2f8a4a', 0.3)));
      lawn.addColorStop(1, css(mix(settings.grass, '#ffffa8', 0.25)));
      pen.fillStyle = lawn;
      pen.fillRect(-12, 0, COVERS, DEEP);
      for (let i = 0; i < 1500; i++) {
        pen.fillStyle = `rgb(${random(0, 1) > 0.5 ? '250 255 170' : '30 110 60'} / ${random(0.08, 0.22)})`;
        pen.beginPath();
        pen.ellipse(random(-11.8, 11.8), random(0, DEEP), random(0.05, 0.22), random(0.03, 0.1), 0, 0, 7);
        pen.fill();
      }
      // It grows out of the grass round the pitch in tufts, or a wide screen shows a straight line beside the fence.
      const nearest = pen.createLinearGradient(0, 0.25, 0, 1.5);
      nearest.addColorStop(0, settings.front);
      nearest.addColorStop(1, `${settings.front}00`);
      pen.fillStyle = nearest;
      pen.fillRect(-12, 0, COVERS, 1.5);
      // A path of pale sand from the fence to the gate in the middle.
      pen.fillStyle = '#f3e3bf';
      pen.fillRect(-0.62, 0, 1.24, DEEP);
      pen.fillStyle = 'rgb(150 110 70 / 0.35)';
      for (const x of [-0.66, 0.58]) pen.fillRect(x, 0, 0.08, DEEP);

      const bank = (wide: number, ink: string) => {
        pen.strokeStyle = ink;
        pen.lineWidth = wide;
        pen.beginPath();
        for (let x = -12.6; x <= 12.6; x += 0.1) pen.lineTo(x, stream(x));
        pen.stroke();
      };
      bank(1.24, css(mix(settings.grass, '#1f5a3a', 0.55)));
      bank(1.08, css(mix(settings.water, '#ffffff', 0.55)));
      bank(0.96, settings.water);
      bank(0.4, css(mix(settings.water, '#0c5fb8', 0.45)));
      for (let x = -12; x < 12; x += random(0.16, 0.42)) {
        for (const side of [-1, 1]) {
          const size = random(0.07, 0.17);
          const y = stream(x) + side * random(0.52, 0.64);
          pen.fillStyle = css(mix(settings.stones, '#4a4468', 0.5));
          pen.beginPath();
          pen.ellipse(x, y, size, size * 0.8, 0, 0, 7);
          pen.fill();
          pen.fillStyle = css(mix(settings.stones, '#ffffff', random(0.1, 0.5)));
          pen.beginPath();
          pen.ellipse(x - size * 0.12, y + size * 0.2, size * 0.8, size * 0.52, 0, 0, 7);
          pen.fill();
        }
      }
      // Stepping stones carry the path across.
      for (const y of [-0.34, 0, 0.34]) {
        pen.fillStyle = css(mix(settings.stones, '#ffffff', 0.45));
        pen.beginPath();
        pen.ellipse(0, stream(0) + y, 0.36, 0.13, 0, 0, 7);
        pen.fill();
      }
      const inks = blossomInks(settings.blossom);
      for (let i = 0; i < 34; i++) {
        const x = random(-11.5, 11.5);
        const y = random(1.4, 4.9);
        if (Math.abs(x) < 1 || Math.abs(y - stream(x)) < 0.95) continue;
        puff(pen, random, x, y, random(0.12, 0.26), inks, 22);
      }
      for (let i = 0; i < 900; i++) {
        pen.fillStyle = css(random(0, 1) > 0.4 ? inks.light : inks.main);
        pen.globalAlpha = random(0.6, 1);
        pen.fillRect(random(-12, 12), random(1, DEEP), 0.07, 0.05);
      }
    });
    map.wrapS = RepeatWrapping;
    const { halfWidth } = backdrop(arena, 0.9);
    const fence = farSide(arena);
    const ground = new PlaneGeometry(halfWidth * 2, DEEP).rotateX(-Math.PI / 2);
    // Just over the floor, which runs on under it.
    ground.translate(0, 0.015, fence - DEEP / 2 - 0.12);
    const uv = ground.getAttribute('uv');
    const at = ground.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + at.getX(i) / COVERS, 1 + (at.getZ(i) - fence) / DEEP);
    const material = new MeshBasicMaterial({ map });
    map.anisotropy = 2;
    const object = new Mesh(ground, material);
    object.renderOrder = NEAREST_FIRST.garden;
    if (quality === 'low') return { object };

    const time = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.time = time;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float time;')
        // Whatever is bluer than it is red is water. It flows to the right.
        .replace('#include <map_fragment>', `
          #include <map_fragment>
          float wet = smoothstep(0.2, 0.42, diffuseColor.b - diffuseColor.r);
          vec2 at = vec2(vMapUv.x * ${COVERS.toFixed(1)} - time * 0.35, vMapUv.y * ${DEEP.toFixed(1)});
          float ripple = sin(at.x * 5.0 + sin(at.y * 9.0 + time) * 1.4) * sin(at.y * 21.0 + sin(at.x * 3.0 - time * 0.7) * 2.0);
          diffuseColor.rgb += wet * (0.08 * ripple + 0.6 * smoothstep(0.86, 0.99, ripple));`);
    };
    return { object, update: (seconds) => void (time.value += seconds) };
  },
});
