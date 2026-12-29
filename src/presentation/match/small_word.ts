import { type Camera, Color, Sprite, SpriteMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import { vivid } from '../effects/shared/sparks.ts';
import { isCalm } from '../library/lettering.ts';
import { drawn } from '../scenery/shared/build.ts';

/** The room for one word. */
const PAPER = { width: 512, height: 160 };
const COLUMNS = 2;
const SLIM = PAPER.height / PAPER.width;
/** How high the middle of somebody is. */
const BODY = 0.8;
const FONT = 'italic 900 98px "Exo 2", sans-serif';
/** Over everybody, and under her name. */
const ORDER = 28;

/** Painted like this, and turned into somebody's colour as it is drawn. Nothing else in a word is bluer than it is red. */
const TINTED = '#0000ff';

/** A few letters, thick and outlined, each a little askew. `middle` is where the middle of it goes. */
function paint(pen: CanvasRenderingContext2D, word: string, middle: { x: number; y: number }) {
  pen.font = FONT;
  pen.textBaseline = 'middle';
  pen.textAlign = 'left';
  pen.lineJoin = 'round';
  const letters = [...word];
  const wide = letters.map((letter) => pen.measureText(letter).width);
  const all = wide.reduce((sum, each) => sum + each, 0);
  const fit = Math.min(1, (PAPER.width - 56) / all);
  const fill = pen.createLinearGradient(0, -48, 0, 48);
  for (const [at, ink] of [[0, '#ffffff'], [0.45, '#fff2b0'], [0.55, '#ffd23f'], [1, '#ff9a1f']] as const) fill.addColorStop(at, ink);
  // The edges of all of them first, or each would lie on the letter before.
  for (const layer of ['dark', 'edge', 'face'] as const) {
    let x = -all / 2;
    letters.forEach((letter, i) => {
      pen.setTransform(fit, 0, 0, fit, middle.x, middle.y);
      pen.translate(x + (wide[i] ?? 0) / 2, i % 2 ? 5.5 : -5.5);
      pen.rotate((i % 2 ? 1 : -1) * 0.05);
      const left = -(wide[i] ?? 0) / 2;
      if (layer === 'face') {
        pen.fillStyle = fill;
        pen.fillText(letter, left, 0);
      } else {
        pen.strokeStyle = layer === 'dark' ? '#14162a' : TINTED;
        pen.lineWidth = layer === 'dark' ? 34 : 19;
        pen.strokeText(letter, left, 0);
      }
      x += wide[i] ?? 0;
    });
  }
  pen.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * One small word where something great has just happened, such as SMOOTH! It goes along beside her for a moment, on the side
 * she comes from, and then stays, low over the pitch, because whoever plays looks there. It makes way for the ball and never
 * leaves the picture.
 */
export function createSmallWord({ length, width: deep }: { length: number; width: number }) {
  // All of them on one sheet, painted before play: painting even one takes longer than a picture may.
  const words = [...new Set(Object.values(cfg('excitement.words')).flat())];
  const rows = Math.ceil(words.length / COLUMNS);
  const pens: CanvasRenderingContext2D[] = [];
  const map = drawn(PAPER.width * COLUMNS, PAPER.height * rows, (pen) => void pens.push(pen));
  map.repeat.set(1 / COLUMNS, 1 / rows);
  // The page may not have the font yet.
  void document.fonts.load(FONT).then(() => {
    for (const pen of pens) words.forEach((word, i) => paint(pen, word, { x: ((i % COLUMNS) + 0.5) * PAPER.width, y: (Math.floor(i / COLUMNS) + 0.5) * PAPER.height }));
    map.needsUpdate = true;
  });
  const material = new SpriteMaterial({ map, depthTest: false, transparent: true });
  const tint = { value: new Color() };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tint = tint;
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform vec3 tint;\nvoid main() {')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float own = clamp(diffuseColor.b - diffuseColor.r, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, tint, own);`);
  };
  const sprite = new Sprite(material);
  sprite.renderOrder = ORDER;
  sprite.visible = false;
  let age = Infinity;
  let solid = 1;
  let lean = 0;
  const from = new Vector3();
  const way = { x: 1, z: 0 };
  /** -1 for on the left of her in the picture, 1 for on the right. Chosen with the first picture of it. */
  let side = 0;
  const lastFeet = new Vector3();
  const right = new Vector3();
  const above = new Vector3();
  const seen = new Vector3();
  const ball = new Vector3();
  const body = new Vector3();

  return {
    object: sprite,
    /** `at` is where it happened, on the ground, and `going` which way she went, 1 long. */
    say(word: string, at: { x: number; z: number }, going: { x: number; z: number }, color: string, leaning: number) {
      const place = words.indexOf(word);
      if (place < 0) return;
      map.offset.set((place % COLUMNS) / COLUMNS, 1 - (Math.floor(place / COLUMNS) + 1) / rows);
      tint.value.copy(vivid(color));
      from.set(at.x, 0, at.z);
      lastFeet.copy(from);
      Object.assign(way, going);
      age = 0;
      side = 0;
      solid = 1;
      lean = leaning;
    },
    /**
     * `home` is a camera on the whole pitch: the word is as big in the picture as it would be there. `feet` is where she is now, and
     * nothing for a word about the ball.
     */
    draw(balls: readonly Vector3[], camera: Camera, home: Camera, seconds: number, feet?: { x: number; z: number }) {
      const { seconds: lasts, width, rises, up, beside, followSeconds, fence } = cfg('excitement.word');
      sprite.visible = age < lasts;
      if (!sprite.visible) return;
      const calm = isCalm();
      const share = age / lasts;
      const metre = (of: Camera) => (of.projectionMatrix.elements[5] ?? 1) / -seen.copy(sprite.position).applyMatrix4(of.matrixWorldInverse).z;
      if (feet) {
        const along = Math.max(0, 1 - age / followSeconds);
        const [movedX, movedZ] = [feet.x - lastFeet.x, feet.z - lastFeet.z];
        // Put back in place for a kick-off.
        if (Math.hypot(movedX, movedZ) < 1) from.add(seen.set(movedX * along, 0, movedZ * along));
        lastFeet.set(feet.x, 0, feet.z);
      }
      sprite.position.copy(from);
      const near = metre(home) / metre(camera);
      // It lands: too big, a little too small, and then right.
      const lands = calm ? 1 : share < 0.1 ? 1.6 - share * 7 : share < 0.2 ? 0.9 + (share - 0.1) : 1;
      const wide = width * lands * near;
      const high = wide * SLIM;
      sprite.scale.set(wide, high, 1);
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      if (!side) {
        // Where the ball is not. If it is above or below her, then where she comes from, or else towards the middle of the picture.
        const [nearest] = balls.map((each) => seen.subVectors(each, from).dot(right)).sort((one, two) => Math.abs(one) - Math.abs(two));
        const ways = [nearest ?? 0, (way.x * right.x + way.z * right.z) * 0.5, seen.copy(from).project(camera).x];
        side = -Math.sign(ways.find((across) => Math.abs(across) > 0.15) ?? 1);
      }
      const away = side * (width * near * 0.5 + beside);
      const edge = { x: length / 2, z: deep / 2 - fence };
      const x = Math.min(edge.x, Math.max(-edge.x, from.x + right.x * away));
      const z = Math.min(edge.z, Math.max(-edge.z, from.z + right.z * away));
      sprite.position.set(x, up * near + (calm ? 0 : rises * near * (1 - (1 - share) ** 3)), z);
      material.rotation = calm ? 0 : lean;

      const wider = (camera.projectionMatrix.elements[5] ?? 1) / (camera.projectionMatrix.elements[0] ?? 1);
      const size = metre(camera);
      seen.copy(sprite.position).project(camera);
      const [halfWide, halfHigh] = [(wide * 0.5 * size) / wider, high * 0.5 * size];
      const inside = { x: Math.max(0, 0.97 - halfWide), top: 0.7 - halfHigh, bottom: halfHigh - 0.95 };
      const [moveX, moveY] = [Math.min(inside.x, Math.max(-inside.x, seen.x)) - seen.x, Math.min(inside.top, Math.max(inside.bottom, seen.y)) - seen.y];
      if (moveX || moveY) {
        above.setFromMatrixColumn(camera.matrixWorld, 1);
        sprite.position.addScaledVector(right, (moveX * wider) / size).addScaledVector(above, moveY / size);
        seen.copy(sprite.position).project(camera);
      }
      if (feet) body.set(feet.x, BODY, feet.z);
      // Nor does it lie over her when she turns back into it.
      const hides = [...balls, ...(feet ? [body] : [])].some((each) => {
        ball.copy(each).project(camera);
        return Math.abs(ball.x - seen.x) * wider < (width * near * 0.5 + 0.25) * size && Math.abs(ball.y - seen.y) < (width * near * 0.2 + 0.25) * size;
      });
      // Later on it does not come back, or it would blink.
      const change = hides ? -seconds : age < followSeconds ? seconds : 0;
      solid = Math.min(1, Math.max(0, solid + change / 0.12));
      material.opacity = solid * Math.min(1, (1 - share) * 5);
      age += seconds;
    },
    dispose() {
      map.dispose();
      material.dispose();
    },
  };
}
