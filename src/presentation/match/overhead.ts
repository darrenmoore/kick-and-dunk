import { type Camera, Group, MathUtils, Sprite, SpriteMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { Timing } from '../../simulation/shot.ts';
import { isCalm } from '../library/lettering.ts';
import { drawn } from '../scenery/shared/build.ts';
import { createPowerBar } from './power_bar.ts';

const TAG = { width: 512, height: 160 };
const FONT = 'italic 900 84px "Exo 2", sans-serif';
const PRAISE = { width: 640, height: 180 };
const PRAISE_FONT = 'italic 900 118px "Exo 2", sans-serif';
/** On top of everything in the picture. */
const ORDER = 30;
/** How quickly it makes way for the ball, and comes back. */
const FADE_SECONDS = 0.12;

/** The camera of this picture, and one that sees the whole pitch. In that view they are in the same place. */
export interface Watching { camera: Camera; home: Camera }

const sprite = (material: SpriteMaterial, order: number) => {
  const made = new Sprite(material);
  made.renderOrder = ORDER + order;
  return made;
};

/** Her name with a pointer under it. The second of two people has a diamond instead of an arrow. */
function nameTag(name: string, color: string, isSecond: boolean) {
  const map = drawn(TAG.width, TAG.height, () => {});
  const { image } = map;
  const pen = image instanceof HTMLCanvasElement ? image.getContext('2d') : null;
  function paint() {
    if (!pen) return;
    const middle = TAG.width / 2;
    pen.clearRect(0, 0, TAG.width, TAG.height);
    pen.font = FONT;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    pen.strokeStyle = '#14162a';
    pen.fillStyle = '#ffffff';
    pen.lineWidth = 22;
    pen.strokeText(name, middle, 52, TAG.width - 40);
    pen.fillText(name, middle, 52, TAG.width - 40);
    pen.beginPath();
    const across = isSecond ? 24 : 28;
    pen.moveTo(middle - across, isSecond ? 126 : 112);
    if (isSecond) pen.lineTo(middle, 102);
    pen.lineTo(middle + across, isSecond ? 126 : 112);
    pen.lineTo(middle, isSecond ? 150 : 146);
    pen.closePath();
    pen.lineWidth = 14;
    pen.stroke();
    pen.fillStyle = color;
    pen.fill();
    map.needsUpdate = true;
  }
  paint();
  // Painted again once the font has come, if the page did not have it yet.
  void document.fonts.load(FONT).then(paint);
  const tag = sprite(new SpriteMaterial({ map, depthTest: false, transparent: true }), 0);
  const { width } = cfg('game.cues.nameTag');
  tag.scale.set(width, (width * TAG.height) / TAG.width, 1);
  tag.center.set(0.5, 0);
  return tag;
}

/** The word for how a shot was let go: PERFECT! in the bright stripe, or a silly one after it. It pops up over her head and is soon gone. */
function shotWord() {
  const { color, width, words } = cfg('game.cues.shotWord');
  // All on one sheet, because painting takes longer than a picture may.
  const all = [...words.perfect.map((word) => ({ word, edge: words.perfectEdge })), ...words.wild.map((word) => ({ word, edge: words.wildEdge }))];
  const map = drawn(PRAISE.width, PRAISE.height * all.length, () => {});
  map.repeat.set(1, 1 / all.length);
  const { image } = map;
  const pen = image instanceof HTMLCanvasElement ? image.getContext('2d') : null;
  function paint() {
    if (!pen) return;
    const [x, most] = [PRAISE.width / 2, PRAISE.width - 50];
    pen.clearRect(0, 0, PRAISE.width, PRAISE.height * all.length);
    pen.font = PRAISE_FONT;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    all.forEach(({ word, edge }, i) => {
      const y = (i + 0.5) * PRAISE.height;
      for (const [ink, wide] of [['#14162a', 40], [edge, 20]] as const) {
        pen.strokeStyle = ink;
        pen.lineWidth = wide;
        pen.strokeText(word, x, y, most);
      }
      pen.fillStyle = color;
      pen.fillText(word, x, y, most);
    });
    map.needsUpdate = true;
  }
  paint();
  void document.fonts.load(PRAISE_FONT).then(paint);
  const word = sprite(new SpriteMaterial({ map, depthTest: false, transparent: true }), 5);
  word.visible = false;
  let age = Infinity;
  let isWild = false;
  /** Whose turn it is among the silly ones. */
  let turn = 0;
  return {
    object: word,
    start(how: Timing) {
      age = 0;
      isWild = how === 'wild';
      const row = isWild ? words.perfect.length + (turn++ % words.wild.length) : 0;
      map.offset.set(0, 1 - (row + 1) / all.length);
    },
    draw(seconds: number) {
      const { seconds: lasts, rises } = cfg('game.cues.shotWord');
      word.visible = age < lasts;
      if (!word.visible) return;
      const share = age / lasts;
      // Too big at first, and then it settles.
      const size = isCalm() ? 1 : 1 + 0.5 * Math.max(0, 1 - share * 6);
      word.scale.set(width * size, (width * size * PRAISE.height) / PRAISE.width, 1);
      word.position.y = 0.42 + (isCalm() ? 0 : rises * (1 - (1 - share) ** 2));
      word.material.opacity = Math.min(1, (1 - share) * 4);
      word.material.rotation = isWild && !isCalm() ? 0.16 * Math.sin(age * 22) * (1 - share) : 0;
      age += seconds;
    },
  };
}

/** What floats over her head: her name, and the bar while she charges a shot. It fades when the ball is behind it. */
export function createOverhead(name: string, color: string, isSecond = false) {
  const tag = nameTag(name, color, isSecond);
  const bar = createPowerBar(ORDER + 1);
  const word = shotWord();
  const object = new Group().add(tag, bar.object, word.object);
  const seen = new Vector3();
  const ball = new Vector3();
  let solid = 1;

  /** How big a metre is here, in shares of half the picture's height. */
  function metreIn(camera: Camera): number {
    const { z } = seen.copy(object.position).applyMatrix4(camera.matrixWorldInverse);
    return (camera.projectionMatrix.elements[5] ?? 1) / -z;
  }

  /** Whether a ball is where the tag is in the picture. */
  function covers(at: Vector3, camera: Camera): boolean {
    seen.copy(object.position).project(camera);
    ball.copy(at).project(camera);
    // In shares of half the picture's height, whatever shape the screen is.
    const metre = (object.scale.x * (camera.projectionMatrix.elements[5] ?? 1)) / camera.position.distanceTo(object.position);
    const wider = (camera.projectionMatrix.elements[5] ?? 1) / (camera.projectionMatrix.elements[0] ?? 1);
    const { width } = cfg('game.cues.nameTag');
    return Math.abs(ball.x - seen.x) * wider < (width / 2) * metre && ball.y > seen.y - 0.3 * metre && ball.y < seen.y + 0.75 * metre;
  }

  return {
    object,
    /** `head` is the top of her head, and `wider` how much wider the stripe on the bar is than usual. */
    draw(head: Vector3, charge: number, wider: number, balls: readonly Vector3[], { camera, home }: Watching, seconds: number) {
      object.position.copy(head);
      object.position.y += cfg('game.cues.chargeBar.aboveHead');
      // As big as in the view of the whole pitch, however near this one is, or her name would hide whoever is behind it.
      object.scale.setScalar(metreIn(home) / metreIn(camera));
      const hides = balls.some((at) => covers(at, camera));
      solid = MathUtils.clamp(solid + (hides ? -seconds : seconds) / FADE_SECONDS, cfg('game.cues.nameTag.faintest'), 1);
      tag.material.opacity = solid;
      tag.position.y = charge > 0 ? 0.2 : -0.06;
      bar.fade(solid);
      bar.show(charge, wider, seconds);
      word.draw(seconds);
    },
    /** She let go at the best moment, or too late. */
    sayHow: (how: Timing) => word.start(how),
  };
}
