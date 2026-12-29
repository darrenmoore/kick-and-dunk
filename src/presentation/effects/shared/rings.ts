import { drawn } from '../../scenery/shared/build.ts';
import { once } from './once.ts';

/** A bright line round the edge with light spilling inwards. White, so that it takes any colour. */
export const ringPicture = once(() => drawn(256, 256, (pen) => {
  const fill = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, cover] of [[0, 0], [0.7, 0], [0.86, 0.22], [0.93, 1], [0.965, 1], [1, 0]] as const) {
    fill.addColorStop(at, `rgb(255 255 255 / ${cover})`);
  }
  pen.fillStyle = fill;
  pen.fillRect(0, 0, 256, 256);
}));
