import { AdditiveBlending, Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { drawn } from '../scenery/shared/build.ts';
import { once } from './shared/once.ts';

const COLOURS = ['#ffd23f', '#ff3fb4', '#45dcff'];
const FADE_IN = 0.18;
const FADE_OUT = 1;

/** Narrow at the bottom, wide and faint at the top. */
const beamPicture = once(() => drawn(128, 256, (pen) => {
  for (let y = 0; y < 256; y++) {
    const up = 1 - y / 256;
    const half = 6 + up * 56;
    const strength = (1 - up) ** 0.8 * Math.min(1, up * 14);
    const across = pen.createLinearGradient(64 - half, 0, 64 + half, 0);
    across.addColorStop(0, 'rgb(255 255 255 / 0)');
    across.addColorStop(0.5, `rgb(255 255 255 / ${strength})`);
    across.addColorStop(1, 'rgb(255 255 255 / 0)');
    pen.fillStyle = across;
    pen.fillRect(0, y, 128, 1);
  }
}));

/** Searchlights that swing about over the crowd. They stand up facing the camera, behind everything. */
const lightBeams: Effect = {
  label: 'Light beams',
  seconds: () => cfg('effects.lightBeams.seconds'),
  shownAt: 'goal',
  closeUp: 3.4,
  build({ random }) {
    const picture = beamPicture();
    const count = cfg('effects.lightBeams.beams');
    const beams = Array.from({ length: count }, (_, i) => {
      const beam = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), new MeshBasicMaterial({
        map: picture, transparent: true, blending: AdditiveBlending, depthWrite: false,
      }));
      beam.position.z = i * 0.01;
      return beam;
    });
    const offsets = beams.map(() => random() * Math.PI * 2);
    const white = new Color('#ffffff');

    return {
      object: new Group().add(...beams),
      start({ color }) {
        beams.forEach(({ material }, i) => material.color.set(i % 2 ? COLOURS[(i >> 1) % COLOURS.length] ?? color : color).lerp(white, 0.2));
      },
      draw(age) {
        const { seconds, length, width, across, sweepDegrees, brightness } = cfg('effects.lightBeams');
        const shown = Math.min(1, age / FADE_IN) * MathUtils.clamp((seconds - age) / FADE_OUT, 0, 1);
        beams.forEach((beam, i) => {
          const middle = (i / (count - 1) - 0.5) * 2;
          const swing = isCalm() ? 0 : Math.sin(age * 2.6 + (offsets[i] ?? 0)) * MathUtils.degToRad(sweepDegrees);
          beam.rotation.z = -middle * 0.3 + swing;
          beam.position.x = (middle * across) / 2;
          beam.scale.set(width, length, 1);
          beam.material.opacity = brightness * shown;
        });
      },
    };
  },
};
export default lightBeams;
