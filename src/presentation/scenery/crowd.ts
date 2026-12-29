import {
  AdditiveBlending, type BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, PlaneGeometry, Vector3,
} from 'three';
import { cfg } from '../../content/config.ts';
import { definePiece } from '../arena/piece.ts';
import { bottomOfPicture, farSide, halfWidthAt, sightLine } from './shared/backdrop.ts';
import { HOPPING } from './shared/excited.ts';
import { css, drawn, joined, mix, moving, ORDER, painted, repeatable } from './shared/build.ts';

const CELL = 256;
const LOOKS = 8;
/** Where a raised hand is in the picture of a person, as parts of its width and height from the middle. */
const HAND = { x: 0.33, y: 0.4 };
/** How far above the shoulders-up picture's middle the hair ends, as a part of its height. */
const HEAD_TOP = 0.36;
const JUMP = 0.18;
/** People differ in size, up to this. */
const BIGGEST = 1.12;
const CHEER_SECONDS = 4;
const LIGHT_STEPS = 4;

/** Someone from behind, head and shoulders, in a box 100 wide. Even looks have a hand up. */
function person(pen: CanvasRenderingContext2D, look: number) {
  const round = (x: number, y: number, rx: number, ry = rx) => {
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pen.fill();
  };
  round(50, 41, 18, 20);
  round(31, 44, 4, 6);
  round(69, 44, 4, 6);
  pen.fillRect(43, 55, 14, 14);
  pen.beginPath();
  pen.moveTo(14, 101);
  pen.bezierCurveTo(15, 74, 24, 68, 44, 66);
  pen.lineTo(56, 66);
  pen.bezierCurveTo(76, 68, 85, 74, 86, 101);
  pen.fill();
  const hair: readonly (() => void)[] = [
    () => round(50, 34, 20, 18),
    () => { round(50, 35, 20, 18); round(50, 15, 8); },
    () => { round(50, 32, 19, 15); pen.fillRect(28, 32, 44, 5); },
    () => { round(50, 36, 21, 19); round(75, 38, 8, 15); },
    () => { for (const [x, y] of [[36, 24], [45, 18], [56, 18], [65, 25], [50, 30]] as const) round(x, y, 9, 10); },
    () => { round(50, 38, 22, 22); pen.fillRect(28, 38, 44, 25); },
    () => { round(34, 20, 8); round(66, 20, 8); round(50, 34, 20, 17); },
    () => round(50, 31, 25, 21),
  ];
  hair[look]?.();
  if (look % 2) return;
  pen.lineCap = pen.lineJoin = 'round';
  pen.lineWidth = 9;
  pen.beginPath();
  pen.moveTo(76, 82);
  pen.lineTo(88, 56);
  pen.lineTo(83, 18);
  pen.stroke();
  round(83, 12, 7);
}

function people(ink: string, edge: string) {
  return drawn(CELL * LOOKS, CELL, (sheet) => {
    for (let look = 0; look < LOOKS; look++) {
      const cell = document.createElement('canvas');
      cell.width = cell.height = CELL;
      const pen = cell.getContext('2d');
      if (!pen) return;
      // The same person again and again, further to the side and darker, leaves a soft light on one side.
      for (let step = 0; step <= LIGHT_STEPS; step++) {
        const inside = document.createElement('canvas');
        inside.width = inside.height = CELL;
        const layer = inside.getContext('2d');
        if (!layer) return;
        layer.scale(CELL / 100, CELL / 100);
        layer.translate(step * 0.8, step * 0.45);
        const strength = (1 - step / LIGHT_STEPS) ** 1.5;
        const light = layer.createLinearGradient(0, 15, 0, 85);
        light.addColorStop(0, css(mix(ink, edge, strength)));
        light.addColorStop(1, css(mix(ink, edge, strength * 0.25)));
        layer.fillStyle = layer.strokeStyle = light;
        person(layer, look);
        pen.drawImage(inside, 0, 0);
        pen.globalCompositeOperation = 'source-atop';
      }
      sheet.drawImage(cell, look * CELL, 0);
    }
  });
}

/** A glow stick with its light round it: white in the middle, so the colour comes from each stick. */
const stickPicture = () => drawn(64, 128, (pen) => {
  const bar = (thick: number, strength: number) => {
    pen.lineCap = 'round';
    pen.lineWidth = thick;
    pen.strokeStyle = `rgb(255 255 255 / ${strength})`;
    pen.beginPath();
    pen.moveTo(32, 30);
    pen.lineTo(32, 98);
    pen.stroke();
  };
  for (let thick = 56; thick > 14; thick -= 6) bar(thick, 0.055);
  bar(12, 0.75);
  bar(5, 1);
});

export default definePiece({
  label: 'Crowd',
  settings: {
    where: {
      kind: 'choice', label: 'Where', default: 'front',
      options: { front: 'In front, at the bottom', back: 'Behind the fence' },
    },
    rows: { kind: 'number', label: 'Rows', default: 3, min: 2, max: 5, step: 1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 2, step: 0.05 },
    people: { kind: 'color', label: 'People', default: '#170b2c' },
    edge: { kind: 'color', label: 'Light on their hair', default: '#b8587c' },
    sticks: { kind: 'number', label: 'Glow sticks', default: 0.8, min: 0, max: 1, step: 0.05 },
    stickOne: { kind: 'color', label: 'First stick colour', default: '#ff3fe0' },
    stickTwo: { kind: 'color', label: 'Second stick colour', default: '#3fa0ff' },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(23);
    const later = repeatable(24);
    const { size } = settings;
    const front = settings.where === 'front';
    // A camera down among them (showcase.ts) would see nothing but their backs.
    if (front && arena.camera.height < cfg('arenas.limits.cameraHeight').min) return { object: new Group() };
    const rows = quality === 'low' ? 2 : settings.rows;
    const edgeOfPitch = arena.pitch.width / 2 + 0.2;
    const hidesNothingBelow = sightLine(arena, edgeOfPitch, 0);
    const frontRow = Math.max(bottomOfPicture(arena) + 0.2, edgeOfPitch + 0.5);

    const bodies: Matrix4[] = [];
    const shades: Color[] = [];
    const stands: BufferGeometry[] = [];
    const looks: number[] = [];
    const beats: number[] = [];
    const sticks: Matrix4[] = [];
    const stickBeats: number[] = [];
    const stickInks: Color[] = [];
    /** Each is held up when this share of them is. */
    const joins: number[] = [];
    const alight = { value: settings.sticks };
    const turnedToCamera = new Matrix4();
    const object = new Group();

    // The nearest row first, so that what it hides is never worked out.
    for (let row = rows - 1; row >= 0; row--) {
      // Nearer people look much bigger, and are too far from the lights to catch any.
      const near = front ? row / (settings.rows - 1) : 0;
      const big = size * (1 + near * 0.9);
      const shade = new Color().setScalar(1 - near * 0.7);
      const z = front ? frontRow + row * 0.55 * size : farSide(arena) - 0.7 - (rows - 1 - row) * 0.5;
      const reach = halfWidthAt(arena, z);
      const tilt = -Math.atan2(arena.camera.height, arena.camera.distance - z) * (front ? 1 : 0.4);
      // Even the highest hand in the highest jump has to stay under the edge of the pitch.
      const highest = hidesNothingBelow(z) - ((HAND.y + 0.08 + JUMP) * BIGGEST * big) / Math.cos(tilt) - row * 0.2 * size;
      const y = front ? highest : 1.05 * size + (rows - 1 - row) * 0.2 * size;
      turnedToCamera.makeRotationX(tilt);
      for (let x = -reach + random(0, big); x < reach; x += random(0.5, front ? 1.15 : 0.75) * big) {
        const beat = random(0, 6.28);
        const look = Math.floor(random(0, LOOKS));
        const at = new Matrix4().makeTranslation(x, y + random(-0.34, 0) * big, z + random(0, 0.1))
          .multiply(turnedToCamera).scale(new Vector3().setScalar((random(0.8, BIGGEST) * big) / size));
        bodies.push(at);
        shades.push(shade);
        looks.push(look);
        beats.push(beat);
        // Sticks reach higher than hands, so those nearest the pitch go without.
        if (look % 2 || (front && row === 0)) continue;
        const when = random(0, 1);
        // Those that only come out later have luck of their own, or everybody would stand somewhere else.
        const luck = when > settings.sticks ? later : random;
        sticks.push(at.clone()
          .multiply(new Matrix4().makeTranslation(HAND.x * size, HAND.y * size, 0.03))
          .multiply(new Matrix4().makeRotationZ(luck(-0.45, 0.45))));
        stickBeats.push(beat);
        joins.push(when);
        stickInks.push(new Color(luck(0, 1) < 0.65 ? settings.stickOne : settings.stickTwo));
      }
      if (!front) continue;
      // Hides where their picture ends, however tall the screen is.
      stands.push(painted(new PlaneGeometry(reach * 2, 8), shade.clone().multiply(new Color(settings.people)))
        .translate(0, -4 - 0.4 * big, -0.02).applyMatrix4(turnedToCamera).translate(0, y, z));
    }
    if (stands.length) object.add(new Mesh(joined(stands), new MeshBasicMaterial({ vertexColors: true })));

    const cheer = { value: 0 };
    const excited = { value: 0 };
    const move = `
      transformed.y += ${size.toFixed(2)} * (0.025 * sin(time * 2.2 + beat)
        + ${HOPPING} * ${JUMP.toFixed(2)} * abs(sin(time * 5.0 + beat)));`;
    const crowd = new InstancedMesh(
      new PlaneGeometry(size, size).setAttribute('beat', new InstancedBufferAttribute(new Float32Array(beats), 1)),
      new MeshBasicMaterial({ map: people(settings.people, settings.edge), alphaTest: 0.35 }),
      bodies.length,
    );
    crowd.geometry.setAttribute('look', new InstancedBufferAttribute(new Float32Array(looks), 1));
    bodies.forEach((matrix, i) => {
      crowd.setMatrixAt(i, matrix);
      crowd.setColorAt(i, shades[i] ?? new Color());
    });
    const times = [moving(
      crowd.material, `vMapUv.x = (vMapUv.x + look) / ${LOOKS.toFixed(1)};${move}`,
      { uniforms: { cheer, excited }, attributes: ['beat', 'look'] },
    )];
    object.add(crowd);

    if (sticks.length) {
      const material = new MeshBasicMaterial({
        map: stickPicture(), transparent: true, blending: AdditiveBlending, depthWrite: false,
      });
      const stick = new InstancedMesh(
        new PlaneGeometry(0.32 * size, 0.62 * size).translate(0, 0.12 * size, 0)
          .setAttribute('beat', new InstancedBufferAttribute(new Float32Array(stickBeats), 1))
          .setAttribute('joins', new InstancedBufferAttribute(new Float32Array(joins), 1)),
        material, sticks.length,
      );
      sticks.forEach((matrix, i) => {
        stick.setMatrixAt(i, matrix);
        stick.setColorAt(i, stickInks[i] ?? new Color());
      });
      if (!front) stick.renderOrder = ORDER.behindFence;
      times.push(moving(material, `transformed *= clamp((alight - joins) * 12.0, 0.0, 1.0);
        transformed.x += position.y * 0.35 * sin(time * 1.9 + beat);${move}`,
        { uniforms: { cheer, excited, alight }, attributes: ['beat', 'joins'] }));
      object.add(stick);
    }

    return {
      object,
      update(seconds) {
        for (const time of times) time.value += seconds;
        cheer.value = Math.max(0, cheer.value - seconds / CHEER_SECONDS);
      },
      onScore: () => void (cheer.value = 1),
      onExcited(how) {
        excited.value = how;
        // Some of them are put away while it is calm, so that there are more to come.
        alight.value = settings.sticks * (0.5 + 0.5 * how) + (settings.sticks ? (1 - settings.sticks) * how : 0);
      },
    };
  },
});
