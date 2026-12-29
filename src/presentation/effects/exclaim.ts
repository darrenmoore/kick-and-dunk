import { MathUtils, Sprite, SpriteMaterial, type Texture } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { drawn } from '../scenery/shared/build.ts';

const PICTURE = 128;

/** One sign, 100 high, standing on 0,0. */
type Sign = (pen: CanvasRenderingContext2D) => void;
const bang: Sign = (pen) => {
  pen.beginPath();
  pen.moveTo(-15, -100);
  pen.lineTo(17, -100);
  pen.lineTo(8, -34);
  pen.lineTo(-8, -34);
  pen.closePath();
  pen.moveTo(12, -11);
  pen.arc(0, -11, 12, 0, Math.PI * 2);
};
const query: Sign = (pen) => {
  pen.beginPath();
  // Round the outside, down to the stem, and back along the inside.
  pen.arc(0, -70, 30, Math.PI, Math.PI * 0.32);
  pen.lineTo(9, -30);
  pen.lineTo(-9, -30);
  pen.lineTo(-9, -48);
  pen.arc(0, -70, 12, Math.PI * 0.4, Math.PI, true);
  pen.closePath();
  pen.moveTo(12, -11);
  pen.arc(0, -11, 12, 0, Math.PI * 2);
};

const SAYS: Readonly<Record<string, readonly Sign[]>> = { '!': [bang], '!!': [bang, bang], '!?': [bang, query] };
export const EXCLAIMS = Object.keys(SAYS);

const painted = new Map<string, Texture>();
function pictureOf(says: string): Texture {
  const known = painted.get(says);
  if (known) return known;
  const signs = SAYS[says] ?? [bang];
  const made = drawn(PICTURE, PICTURE, (pen) => {
    pen.lineJoin = 'round';
    const all = (paint: () => void) => signs.forEach((sign, i) => {
      pen.save();
      pen.translate(PICTURE / 2 + (i - (signs.length - 1) / 2) * 46, PICTURE - 14);
      pen.rotate(0.16 + i * 0.1);
      pen.scale(0.92, 0.92);
      sign(pen);
      paint();
      pen.restore();
    });
    pen.strokeStyle = '#1a1230';
    pen.lineWidth = 17;
    all(() => pen.stroke());
    pen.fillStyle = '#ffd92e';
    all(() => pen.fill());
  });
  painted.set(says, made);
  return made;
}

/** Somebody cannot believe what they see: "!", "!!" or "!?" beside their head, as `picture` says. */
const exclaim: Effect = {
  label: 'Oh no!',
  seconds: () => cfg('effects.exclaim.seconds'),
  shownAt: 'ball',
  closeUp: 1,
  build() {
    const sprite = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false, map: pictureOf('!') }));
    sprite.center.set(0.5, 0);
    sprite.renderOrder = 3;
    return {
      object: sprite,
      start({ picture = '!' }) { sprite.material.map = pictureOf(picture); },
      draw(age) {
        const { seconds, size } = cfg('effects.exclaim');
        // Jumps out a little too big, and stands still.
        const pop = MathUtils.clamp(age / 0.12, 0.2, 1);
        sprite.scale.setScalar(size * (pop + 0.35 * Math.sin(pop * Math.PI)));
        sprite.material.opacity = Math.min(1, (seconds - age) / 0.2);
      },
    };
  },
};
export default exclaim;
