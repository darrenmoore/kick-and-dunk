import { type Camera, Sprite, SpriteMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import { drawn } from '../scenery/shared/build.ts';

const PAPER = 128;
/** Under the names of people. */
const ORDER = 26;

/** A small hollow arrow over the teammate a person would become with a press. Full ones are over whom they are playing now. */
export function createNextMark(color: string) {
  const map = drawn(PAPER, PAPER, (pen) => {
    pen.lineJoin = 'round';
    pen.beginPath();
    pen.moveTo(24, 34);
    pen.lineTo(104, 34);
    pen.lineTo(64, 94);
    pen.closePath();
    for (const [ink, width] of [['#14162a', 34], [color, 16]] as const) {
      pen.strokeStyle = ink;
      pen.lineWidth = width;
      pen.stroke();
    }
  });
  const material = new SpriteMaterial({ map, depthTest: false, transparent: true });
  const sprite = new Sprite(material);
  sprite.renderOrder = ORDER;
  sprite.center.set(0.5, 0);
  sprite.visible = false;
  const seen = new Vector3();
  const metre = (of: Camera) => (of.projectionMatrix.elements[5] ?? 1) / -seen.copy(sprite.position).applyMatrix4(of.matrixWorldInverse).z;
  return {
    object: sprite,
    /** `head` is the top of their head, or nothing when there is nobody to change to. */
    draw(head: Readonly<Vector3> | undefined, { camera, home }: { camera: Camera; home: Camera }) {
      sprite.visible = head !== undefined;
      if (!head) return;
      sprite.position.copy(head);
      sprite.position.y += 0.1;
      // As big as in the view of the whole pitch, as names are.
      sprite.scale.setScalar(cfg('game.cues.next.size') * (metre(home) / metre(camera)));
    },
    dispose() {
      map.dispose();
      material.dispose();
    },
  };
}
