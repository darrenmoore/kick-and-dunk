import { MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { NEAREST_FIRST } from './shared/blossom.ts';
import { atPlaces, css, drawn, mix } from './shared/build.ts';

const FLOORS = 5;
/** The picture is 100 wide and this high. */
const HIGH = 190;
const SHARP = 5;

/** A tall wooden tower with a roof for every floor. Painted flat, because it stands far away. */
export default definePiece({
  label: 'Tower with five roofs',
  startsAt: { x: 7.4, z: -4.1 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 2.6, min: 1, max: 8, step: 0.1 },
    wood: { kind: 'color', label: 'Wood', default: '#e2492f' },
    roof: { kind: 'color', label: 'Roofs', default: '#3f6f86' },
    wall: { kind: 'color', label: 'Walls', default: '#fff4e2' },
    gold: { kind: 'color', label: 'Gold', default: '#ffc83d' },
  },
  build({ arena, places, settings }) {
    const map = drawn(100 * SHARP, HIGH * SHARP, (pen) => {
      pen.setTransform(SHARP, 0, 0, SHARP, 50 * SHARP, HIGH * SHARP);
      // From here on x is from the middle and y goes down from the ground, so everything is above 0.
      const shaded = (half: number, light: string, dark: string) => {
        const ink = pen.createLinearGradient(-half, 0, half, 0);
        ink.addColorStop(0, light);
        ink.addColorStop(0.55, light);
        ink.addColorStop(1, dark);
        return ink;
      };
      const night = css(mix(settings.wood, '#1a1236', 0.75));
      pen.fillStyle = shaded(34, '#d8d3c8', '#9a93a4');
      pen.fillRect(-33, -7, 66, 7);
      pen.fillStyle = '#b8b1b4';
      pen.fillRect(-10, -7, 20, 7);

      const step = 29;
      for (let floor = 0; floor < FLOORS; floor++) {
        const half = 25 - floor * 3;
        const foot = -7 - floor * step;
        const eaves = foot - 17;
        const reach = half + 21 - floor * 1.2;
        // Walls, posts and windows.
        pen.fillStyle = shaded(half, settings.wall, css(mix(settings.wall, '#8a7cb0', 0.45)));
        pen.fillRect(-half, eaves, half * 2, 17);
        pen.fillStyle = shaded(half, settings.wood, css(mix(settings.wood, '#4a1440', 0.5)));
        for (const at of [-1, -0.36, 0.36, 1]) pen.fillRect(at * half - 1.6, eaves, 3.2, 17);
        pen.fillRect(-half - 1.5, foot - 3.4, half * 2 + 3, 1.6);
        pen.fillStyle = night;
        pen.fillRect(-half * 0.24, eaves + 5, half * 0.48, 11);
        pen.fillStyle = settings.gold;
        pen.fillRect(-0.5, eaves + 5, 1, 11);
        // The balcony rail.
        pen.fillStyle = shaded(half + 5, settings.wood, css(mix(settings.wood, '#4a1440', 0.5)));
        pen.fillRect(-half - 5, foot - 4.8, half * 2 + 10, 1.1);
        pen.fillRect(-half - 5, foot - 1, half * 2 + 10, 1.4);
        for (let i = 0; i <= 10; i++) pen.fillRect(-half - 5 + (i / 10) * (half * 2 + 9), foot - 5.4, 1, 5);
        // Shade under the roof, then the ends of its beams.
        pen.fillStyle = 'rgb(40 20 70 / 0.42)';
        pen.fillRect(-half, eaves, half * 2, 4.5);
        pen.fillStyle = css(mix(settings.wood, '#ffd9a0', 0.25));
        pen.beginPath();
        pen.moveTo(-reach + 4, eaves);
        pen.lineTo(reach - 4, eaves);
        pen.lineTo(half, eaves + 3.4);
        pen.lineTo(-half, eaves + 3.4);
        pen.fill();
        pen.fillStyle = night;
        for (let x = -reach + 6; x < reach - 5; x += 3.2) pen.fillRect(x, eaves, 1, 2.2);

        const top = half - 3;
        const roof = new Path2D();
        roof.moveTo(-reach, eaves - 4.6);
        roof.quadraticCurveTo(-reach * 0.7, eaves + 0.6, 0, eaves + 0.9);
        roof.quadraticCurveTo(reach * 0.7, eaves + 0.6, reach, eaves - 4.6);
        roof.quadraticCurveTo(reach * 0.72, eaves - 5, top, eaves - 12.6);
        roof.lineTo(-top, eaves - 12.6);
        roof.quadraticCurveTo(-reach * 0.72, eaves - 5, -reach, eaves - 4.6);
        pen.fillStyle = shaded(reach, css(mix(settings.roof, '#d8fbff', 0.38)), css(mix(settings.roof, '#161640', 0.35)));
        pen.fill(roof);
        pen.save();
        pen.clip(roof);
        pen.strokeStyle = css(mix(settings.roof, '#10183a', 0.55));
        pen.globalAlpha = 0.55;
        pen.lineWidth = 0.8;
        for (let i = -14; i <= 14; i++) {
          pen.beginPath();
          pen.moveTo((i / 14) * top, eaves - 13);
          pen.quadraticCurveTo((i / 14) * reach * 0.78, eaves - 6, (i / 14) * reach * 1.04, eaves + 2);
          pen.stroke();
        }
        pen.restore();
        pen.strokeStyle = settings.gold;
        pen.lineWidth = 1.1;
        pen.beginPath();
        pen.moveTo(-reach, eaves - 4.4);
        pen.quadraticCurveTo(-reach * 0.7, eaves + 0.8, 0, eaves + 1.1);
        pen.quadraticCurveTo(reach * 0.7, eaves + 0.8, reach, eaves - 4.4);
        pen.stroke();
        // A bell on each corner.
        pen.fillStyle = settings.gold;
        for (const side of [-1, 1]) pen.fillRect(side * (reach - 0.8) - 0.9, eaves - 4, 1.8, 3.4);
      }
      // The spire, with its rings.
      const spire = -7 - FLOORS * step + 0.6;
      pen.fillStyle = shaded(4, settings.gold, css(mix(settings.gold, '#7a3a10', 0.4)));
      pen.fillRect(-0.9, spire - 34, 1.8, 36);
      for (let i = 0; i < 7; i++) {
        pen.beginPath();
        pen.ellipse(0, spire - 6 - i * 3.3, 4.6 - i * 0.34, 1.1, 0, 0, Math.PI * 2);
        pen.fill();
      }
      pen.beginPath();
      pen.arc(0, spire - 32, 2, 0, Math.PI * 2);
      pen.fill();
    });
    const { height } = settings;
    const object = atPlaces(
      new PlaneGeometry((height * 100) / HIGH, height).translate(0, height / 2, 0),
      new MeshBasicMaterial({ map, alphaTest: 0.5 }),
      fromFence(arena, places),
    );
    object.renderOrder = NEAREST_FIRST.tower;
    return { object };
  },
});
