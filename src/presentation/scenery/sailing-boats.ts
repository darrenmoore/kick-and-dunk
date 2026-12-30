import { type BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Shape, ShapeGeometry, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt } from './shared/backdrop.ts';
import { SHORE } from './shared/bay.ts';
import { wood } from './shared/boats.ts';
import { joined, moving, repeatable } from './shared/build.ts';

const SAILS = [['#ff4f5e', '#fff6e0'], ['#ffc21e', '#ff7a2e'], ['#7a4ad8', '#ffb0d6']] as const;

/** A cloth with straight sides, standing up along X. */
const cloth = (ink: string, ...corners: [x: number, y: number][]): BufferGeometry => {
  const shape = new Shape();
  corners.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return wood(new ShapeGeometry(shape), ink);
};
/** `who` is which of the shapes it belongs to: each copy shows only its own. */
const only = (part: BufferGeometry, who: number) => part.deleteAttribute('normal')
  .setAttribute('who', new Float32BufferAttribute(new Float32Array(part.getAttribute('position').count).fill(who), 1));

/** Little boats with coloured sails, and somebody on a surfboard who jumps when there is a goal. */
export default definePiece({
  label: 'Sailing boats and a surfer',
  settings: {
    many: { kind: 'number', label: 'How many boats', default: 5, min: 0, max: 12, step: 1 },
    size: { kind: 'number', label: 'Size', default: 0.8, min: 0.3, max: 2, step: 0.05 },
    speed: { kind: 'number', label: 'Speed', default: 0.16, min: 0, max: 2, step: 0.02 },
  },
  build({ arena, settings }) {
    const random = repeatable(17);
    const fence = farSide(arena);
    const parts: BufferGeometry[] = [];
    SAILS.forEach(([one, two], who) => {
      const put = (...some: BufferGeometry[]) => parts.push(...some.map((part) => only(part, who)));
      put(
        cloth('#fff6e6', [-0.4, 0], [0.4, 0], [0.54, 0.16], [-0.46, 0.14]).translate(0, 0, 0.02),
        cloth(one, [-0.45, 0.115], [0.505, 0.125], [0.54, 0.16], [-0.46, 0.15]).translate(0, 0, 0.026),
        cloth('#8a5a3c', [-0.012, 0.1], [0.012, 0.1], [0.008, 1.02], [-0.008, 1.02]),
        cloth(one, [-0.03, 0.2], [-0.42, 0.24], [-0.03, 1.0]),
        cloth(two, [-0.03, 0.42], [-0.3, 0.46], [-0.03, 0.72]).translate(0, 0, 0.004),
        cloth(two, [0.03, 0.2], [0.42, 0.2], [0.03, 0.88]),
      );
    });
    const surfer = SAILS.length;
    parts.push(...[
      wood(new SphereGeometry(1, 8, 4).scale(0.42, 0.025, 0.09).rotateZ(0.1).translate(0, 0.05, 0), '#ffcb22'),
      cloth('#8f5836', [-0.13, 0.05], [-0.08, 0.05], [0.0, 0.3], [-0.06, 0.32]), cloth('#8f5836', [0.1, 0.08], [0.15, 0.09], [0.04, 0.32], [-0.02, 0.3]),
      cloth('#ff3f7e', [-0.08, 0.27], [0.06, 0.27], [0.09, 0.52], [-0.04, 0.54]),
      cloth('#8f5836', [-0.04, 0.5], [-0.33, 0.6], [-0.33, 0.64], [-0.02, 0.55]), cloth('#8f5836', [0.06, 0.49], [0.34, 0.5], [0.34, 0.54], [0.08, 0.54]),
      wood(new SphereGeometry(0.095, 7, 5).translate(0.04, 0.65, 0), '#8f5836'), wood(new SphereGeometry(0.1, 7, 4, 0, 6.3, 0, 1.7).translate(0.035, 0.67, 0), '#2a1a24'),
      // White water behind the board.
      wood(new SphereGeometry(1, 6, 4).scale(0.3, 0.06, 0.06).translate(-0.42, 0.03, 0), '#ffffff'),
    ].map((part) => only(part, surfer)));

    const reach = halfWidthAt(arena, fence - 4) * 0.62;
    const { many } = settings;
    const count = many + 1;
    const geometry = joined(parts);
    const each = (name: string, value: (i: number) => number) => geometry.setAttribute(name, new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => value(i)), 1));
    each('own', (i) => (i < many ? i % SAILS.length : surfer));
    each('start', (i) => ((i + random(0.2, 0.8)) / Math.max(1, many)) * reach * 2);
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const cheer = { value: 0 };
    const time = moving(material, `
      if (abs(who - own) > 0.5) transformed = vec3(0.0);
      else {
        float surfing = step(${(surfer - 0.5).toFixed(1)}, own);
        float size = instanceMatrix[0][0];
        float along = time * ${settings.speed.toFixed(2)} * (0.7 + 0.5 * fract(own * 0.37 + start)) * mix(1.0, 4.0, surfing) + start;
        float rock = 0.06 * sin(time * 1.1 + start) + surfing * 0.1 * sin(time * 2.3);
        transformed.xy = mat2(cos(rock), sin(rock), -sin(rock), cos(rock)) * transformed.xy;
        transformed.y += 0.02 * sin(time * 1.5 + start * 2.0) + surfing * cheer * (0.75 * abs(sin(time * 4.2)));
        // Turns round at the ends of the bay.
        float lap = mod(along, ${(reach * 4).toFixed(2)});
        float way = lap < ${(reach * 2).toFixed(2)} ? 1.0 : -1.0;
        transformed.x = transformed.x * way + ((lap < ${(reach * 2).toFixed(2)} ? lap : ${(reach * 4).toFixed(2)} - lap) - ${reach.toFixed(2)}) * mix(1.0, 0.55, surfing) / size;
      }`, { uniforms: { cheer }, attributes: ['who', 'own', 'start'] });
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const surfs = i === many;
      const size = settings.size * (surfs ? 0.8 : random(0.75, 1.05));
      const back = surfs ? SHORE.middle + 0.85 : SHORE.middle + 1.25 + ((i * 0.618) % 1) * 0.75;
      mesh.setMatrixAt(i, new Matrix4().makeScale(size, size, size).setPosition(0, 0.03, fence - back));
    }
    return {
      object: mesh,
      update(seconds) {
        time.value += seconds;
        cheer.value = Math.max(0, cheer.value - seconds / 4);
      },
      onScore: () => void (cheer.value = 1),
    };
  },
});
