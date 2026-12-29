import { Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, type Texture } from 'three';
import { cfg } from '../../content/config.ts';
import { drawn } from '../scenery/shared/build.ts';

/** After everything else that is solid: what she looks like through it, then one later herself and the ball. */
export const OVER_OTHERS = 1;

const PICTURE = 256;
/** Above the pitch lines, too low to see. */
const LIFT = 0.025;
/** An even number, because the energy ring is shortened from both ends at once. */
const SEGMENTS = 96;

/** Something painted on the ground: always there to be seen, whatever the floor. Radius 1 until it is scaled. */
export function groundMark(map: Texture, color: string | Color = '#ffffff'): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const mark = new Mesh(
    new PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map, color, transparent: true, depthWrite: false }),
  );
  mark.position.y = LIFT;
  // Before the players' and the ball's own see-through parts.
  mark.renderOrder = -2;
  return mark;
}

type Stop = readonly [at: number, light: number, cover: number];

/** Rings from the middle (0) to the edge (1): how white, and how solid. */
function rings(stops: readonly Stop[]): Texture {
  return drawn(PICTURE, PICTURE, (pen) => {
    const middle = PICTURE / 2;
    const fill = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
    for (const [at, light, cover] of stops) fill.addColorStop(at, `rgb(${light} ${light} ${light} / ${cover})`);
    pen.fillStyle = fill;
    pen.fillRect(0, 0, PICTURE, PICTURE);
  });
}

/** A bright line with light spilling both ways, and a second thinner one inside. */
export const glowingRing = () => rings([
  [0, 255, 0.05], [0.5, 255, 0.12], [0.56, 255, 0.4], [0.6, 255, 0.4], [0.64, 255, 0.16],
  [0.74, 255, 0.4], [0.78, 255, 1], [0.86, 255, 1], [0.9, 255, 0.35], [1, 255, 0],
]);

/** For the second of two people: broken into thick pieces, so that it differs from hers in shape as well as colour. */
export const brokenRing = () => drawn(PICTURE, PICTURE, (pen) => {
  const pieces = 6;
  const middle = PICTURE / 2;
  pen.translate(middle, middle);
  for (const [width, light, cover] of [[44, 255, 0.18], [34, 10, 0.55], [24, 255, 1]] as const) {
    pen.lineWidth = width;
    pen.strokeStyle = `rgb(${light} ${light} ${light} / ${cover})`;
    for (let i = 0; i < pieces; i++) {
      const from = ((i + 0.17) / pieces) * Math.PI * 2;
      pen.beginPath();
      pen.arc(0, 0, middle * 0.8, from, from + (Math.PI * 2 * 0.66) / pieces);
      pen.stroke();
    }
  }
  pen.fillStyle = 'rgb(255 255 255 / 0.12)';
  pen.beginPath();
  pen.arc(0, 0, middle * 0.62, 0, Math.PI * 2);
  pen.fill();
});

/** Flames all the way round, for somebody whose super is ready. It lies outside her own ring. */
export const superRing = () => drawn(PICTURE, PICTURE, (pen) => {
  const middle = PICTURE / 2;
  const flames = 14;
  pen.translate(middle, middle);
  const flame = (from: number, to: number, wide: number, cover: number) => {
    pen.fillStyle = `rgb(255 255 255 / ${cover})`;
    for (let i = 0; i < flames; i++) {
      pen.beginPath();
      pen.moveTo(-wide, -from);
      // Leaning over, so that they seem to run round her.
      pen.quadraticCurveTo(-wide * 0.2, -(from + to) / 2, wide * 1.6, -(i % 2 ? to : from + (to - from) * 0.6));
      pen.quadraticCurveTo(wide * 1.1, -(from + to) / 2, wide, -from);
      pen.fill();
      pen.rotate((Math.PI * 2) / flames);
    }
  };
  const [inner, outer] = [middle * 0.72, middle * 0.98];
  flame(inner - 4, outer, 17, 0.3);
  flame(inner, outer - 4, 11, 1);
  pen.lineWidth = 6;
  pen.strokeStyle = '#fff';
  pen.beginPath();
  pen.arc(0, 0, inner, 0, Math.PI * 2);
  pen.stroke();
});

/** Dark in the middle like a shadow, with a pale edge that shows on any floor. */
export const landingSpot = () => rings([
  [0, 10, 0.55], [0.6, 10, 0.3], [0.72, 10, 0.15], [0.78, 255, 0.95], [0.9, 255, 0.95], [1, 255, 0],
]);

/**
 * What is left for running faster, as a ring round hers. It gets shorter from the far side, so that the last of it is in front
 * of her feet, where her body never hides it. Nothing to see while it is full.
 */
export function energyRing() {
  const { color, filling, inner, outer, fadeSeconds } = cfg('game.cues.energy');
  const made = (order: number, from: number, to: number, ink: string) => {
    // Turned so that it starts and ends at the far side.
    const ring = new Mesh(new RingGeometry(from, to, SEGMENTS, 1, Math.PI / 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: ink, transparent: true, depthWrite: false }));
    ring.position.y = LIFT;
    ring.renderOrder = order;
    return ring;
  };
  const track = made(-4, inner - 0.03, outer + 0.03, '#14162a');
  const left = made(-3, inner, outer, color);
  const object = new Group().add(track, left);
  const [using, resting] = [new Color(color), new Color(filling)];
  let solid = 0;
  object.visible = false;
  return {
    object,
    show(energy: number, isUsed: boolean, seconds: number) {
      solid = MathUtils.clamp(solid + (energy < 1 ? seconds : -seconds) / fadeSeconds, 0, 1);
      object.visible = solid > 0;
      const half = Math.round((SEGMENTS * energy) / 2);
      left.geometry.setDrawRange((SEGMENTS / 2 - half) * 6, half * 12);
      left.material.color.copy(isUsed ? using : resting);
      left.material.opacity = solid * (isUsed ? 1 : 0.75);
      track.material.opacity = solid * 0.55;
    },
  };
}

/** For everybody but her: a square instead of a ring, so that hers is found by its shape as well as its colour. */
export const roundedSquare = () => drawn(PICTURE, PICTURE, (pen) => {
  const line = (inset: number, width: number, cover: number, light = 255) => {
    pen.lineWidth = width;
    pen.strokeStyle = `rgb(${light} ${light} ${light} / ${cover})`;
    pen.beginPath();
    pen.roundRect(inset, inset, PICTURE - inset * 2, PICTURE - inset * 2, 34);
    pen.stroke();
  };
  pen.fillStyle = 'rgb(255 255 255 / 0.22)';
  pen.beginPath();
  pen.roundRect(36, 36, PICTURE - 72, PICTURE - 72, 30);
  pen.fill();
  for (const width of [34, 26, 18]) line(36, width, 0.12);
  // Dark along both sides of the line, or orange is lost on wood and yellow on sand. Dark times any colour stays dark.
  line(36, 20, 0.6, 10);
  line(36, 10, 0.95);
});
