import {
  AdditiveBlending, BoxGeometry, type Camera, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D,
  RingGeometry, Shape, TorusGeometry,
} from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { arenaShape } from '../../simulation/arena_shape.ts';
import type { MatchEvent, MatchState, SurpriseNow } from '../../simulation/types.ts';
import { disposeAll } from '../arena/dispose.ts';
import { drawn } from '../scenery/shared/build.ts';
import { createTrail } from './trail.ts';

/** `there` and `warning` go from 0 to 1: how much of it is there, and how far the warning has got. */
interface Now {
  there: number; warning: number; at: SurpriseNow['at']; time: number; calm: boolean; camera: Camera;
  /** Seconds since the last picture, since it began, and since somebody took it. */
  seconds: number; age: number; opened: number | null;
}
interface Shown {
  object: Object3D;
  /** Seconds that it can still be seen after somebody has taken it. */
  opensSeconds?: number;
  draw(now: Now): void;
}

/** A beam of light that is brightest at the bottom. */
function beamOf(color: string, radius: number, height: number) {
  const fade = drawn(8, 128, (pen) => {
    const up = pen.createLinearGradient(0, 128, 0, 0);
    up.addColorStop(0, '#ffffff');
    up.addColorStop(1, '#000000');
    pen.fillStyle = up;
    pen.fillRect(0, 0, 8, 128);
  });
  const material = new MeshBasicMaterial({ color, map: fade, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  const beam = new Mesh(new CylinderGeometry(radius * 1.25, radius, height, 28, 1, true).translate(0, height / 2, 0), material);
  beam.renderOrder = -1;
  return { beam, material };
}

function starShape(): Shape {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const [angle, out] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.21 : 0.42];
    if (i) shape.lineTo(Math.cos(angle) * out, Math.sin(angle) * out);
    else shape.moveTo(Math.cos(angle) * out, Math.sin(angle) * out);
  }
  return shape.closePath();
}

/** The place on the ground that something will land on. */
function markOf(color: string, ring: number) {
  const mark = new Mesh(new RingGeometry(ring * 0.78, ring, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -10 }));
  mark.position.y = 0.04;
  mark.renderOrder = -2;
  return mark;
}

/** A ring on the ground and a beam say where, and then a fat golden star comes down it and turns round over the spot. */
function star(_arena: Arena, color: string): Shown {
  const { up, size, falls, ring, beamHeight, coming, here } = cfg('effects.surprises.star');
  const body = new Mesh(
    new ExtrudeGeometry(starShape(), { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0, -0.06),
    new MeshStandardMaterial({ color, emissive: new Color(color), emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.1 }),
  );
  body.castShadow = true;
  body.scale.setScalar(size);
  const mark = markOf(color, ring);
  const { beam, material } = beamOf(color, ring * 0.8, beamHeight);
  return {
    object: new Group().add(body, mark, beam),
    draw({ there, warning, at, time, calm }) {
      const wave = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 5);
      this.object.position.set(at?.x ?? 0, 0, at?.z ?? 0);
      const seen = Math.max(there, warning);
      mark.material.opacity = seen * (0.6 + 0.35 * wave);
      mark.scale.setScalar(there > 0 ? 1 : 1 + 0.25 * wave);
      // Fainter once it is there, or the light would hide the star.
      material.opacity = MathUtils.lerp(warning * coming, here, there) * (0.8 + 0.2 * wave);
      body.visible = there > 0;
      body.position.y = up + (1 - there) ** 2 * falls + (calm ? 0 : Math.sin(time * 2.4) * 0.07);
      body.rotation.y = calm ? 0.35 : time * 2.2;
    },
  };
}

/** A box with a big bow. Somebody beside the pitch throws it in, it bounces once, and its lid flies off when it is taken. */
function present({ pitch }: Arena, color: string): Shown {
  const look = cfg('effects.surprises.present');
  const { size, colors } = look;
  const paint = (shade: string) => new MeshStandardMaterial({ color: shade, emissive: new Color(shade), emissiveIntensity: 0.3, roughness: 0.55 });
  const [purple, pink, yellow] = [paint(colors.box), paint(colors.lid), paint(colors.ribbon)];
  const part = (material: MeshStandardMaterial, [x, y, z]: readonly [number, number, number], up: number) => {
    const mesh = new Mesh(new BoxGeometry(x, y, z), material);
    mesh.position.y = up;
    mesh.castShadow = true;
    return mesh;
  };
  const loop = (side: number) => {
    const mesh = new Mesh(new TorusGeometry(0.17, 0.055, 8, 20), yellow);
    mesh.scale.set(1.25, 0.8, 1);
    mesh.position.set(side * 0.19, 0.3, 0);
    mesh.rotation.z = side * 0.5;
    return mesh;
  };
  const lid = new Group().add(part(pink, [1.1, 0.24, 1.1], 0.12), part(yellow, [0.24, 0.26, 1.12], 0.12), part(yellow, [1.12, 0.26, 0.24], 0.12), loop(-1), loop(1));
  const box = new Group().add(part(purple, [1, 0.7, 1], 0.35), part(yellow, [0.24, 0.7, 1.02], 0.35), part(yellow, [1.02, 0.7, 0.24], 0.35), lid);
  const mark = markOf(color, look.ring);
  const { beam, material } = beamOf(color, look.ring * 0.8, look.beamHeight);
  const trail = createTrail();
  const place = new Group().add(mark, beam);
  return {
    object: new Group().add(place, box, trail.object),
    opensSeconds: look.opensSeconds,
    draw({ there, warning, at, time, calm, camera, seconds, age, opened }) {
      const wave = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 5);
      const { x, z } = at ?? { x: 0, z: 0 };
      const { fliesSeconds } = cfg('surprises.present');
      const flown = Math.min(1, age / fliesSeconds);
      place.position.set(x, 0, z);
      const seen = opened === null ? Math.max(there, warning) : 0;
      mark.material.opacity = seen * (0.6 + 0.35 * wave);
      mark.scale.setScalar(flown >= 1 ? 1 : 1 + 0.25 * wave);
      material.opacity = seen * (flown >= 1 ? look.here : look.coming) * (0.8 + 0.2 * wave);

      box.visible = there > 0;
      // From beside the pitch, nearest to the camera, on the side with more room.
      const from = { x: x + (x > 0 ? -1 : 1) * look.from.x, y: look.from.y, z: pitch.width / 2 + look.from.z };
      const hop = Math.max(0, age - fliesSeconds);
      const landed = calm ? 0 : Math.abs(Math.sin(hop * 9)) * Math.exp(-hop * 6) * 0.7;
      const up = flown < 1 ? from.y * (1 - flown) + 4 * look.arc * flown * (1 - flown) * 0.5 : landed;
      box.position.set(MathUtils.lerp(from.x, x, flown), up, MathUtils.lerp(from.z, z, flown));
      const spin = calm ? 0 : (1 - flown) * look.turns * Math.PI * 2;
      box.rotation.set(spin, 0.5 + (calm ? 0 : Math.sin(time * 1.6) * 0.18), spin * 0.4);
      const open = opened === null ? 0 : Math.min(1, opened / look.opensSeconds);
      box.scale.setScalar(size * (opened === null ? there : 1 - open ** 3) * (flown < 1 || calm ? 1 : 1 + look.hops * 0.4 * Math.max(0, Math.sin(time * 4))));
      lid.position.set(open * 0.8, 0.7 + (calm ? 0 : look.lidUp * Math.sin(open * Math.PI * 0.6)), 0);
      lid.rotation.z = calm ? 0 : -open * 4;
      trail.draw(box.position, there > 0 && flown < 1 && !calm ? 1 : 0, colors.ribbon, camera, seconds, look.trail);
    },
  };
}

/** Rings of gold round both hoops, with light pouring out of them. */
function goldenHoops(arena: Arena, color: string): Shown {
  const { thick, beamHeight } = cfg('effects.surprises.goldenHoops');
  const gold = new MeshStandardMaterial({ color, emissive: new Color(color), emissiveIntensity: 0.9, roughness: 0.3, transparent: true });
  const rings = arenaShape(arena).ends.map(({ hoop }) => {
    const ring = new Mesh(new TorusGeometry(hoop.radius, thick, 12, 44).rotateX(Math.PI / 2), gold);
    const { beam, material } = beamOf(color, hoop.radius * 0.95, beamHeight);
    ring.position.set(hoop.x, hoop.y, hoop.z);
    beam.position.copy(ring.position);
    return { ring, beam, material };
  });
  return {
    object: new Group().add(...rings.flatMap(({ ring, beam }) => [ring, beam])),
    draw({ there, warning, time, calm }) {
      const wave = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 4);
      // While it is coming they only glimmer.
      gold.opacity = Math.max(there, warning * (0.15 + 0.45 * wave));
      for (const { ring, material } of rings) {
        ring.scale.setScalar(1 + there * 0.05 * wave);
        material.opacity = there * (0.55 + 0.25 * wave);
      }
    },
  };
}

/** What a surprise can look like, by the name in `looks` in surprises.json. */
const SHAPES: Readonly<Record<string, (arena: Arena, color: string) => Shown>> = { star, 'golden-hoops': goldenHoops, present };

/** Draws whatever surprise there is in the match. All of them are made before play, or the first would make the picture stop for a moment. */
export function createSurpriseView({ arena, camera, settings }: { arena: Arena; camera: Camera; settings(): { calm: boolean } }) {
  const object = new Group();
  const shown = Object.entries(cfg('surprises.looks')).flatMap(([id, { shows, color }]) => {
    const make = shows !== null && Object.hasOwn(SHAPES, shows) ? SHAPES[shows] : undefined;
    if (!make) return [];
    const made = make(arena, color);
    object.add(made.object);
    return [{ id, made, there: 0, warning: 0, at: null as SurpriseNow['at'], age: 0, opened: null as number | null }];
  });
  let time = 0;
  return {
    object,
    onEvent(event: MatchEvent) {
      if (event.type !== 'surprise' || event.stage !== 'taken') return;
      for (const each of shown) if (each.id === event.surprise && each.made.opensSeconds) each.opened = 0;
    },
    draw({ surprise }: MatchState, seconds: number) {
      time += seconds;
      const { intoSeconds, awaySeconds } = cfg('effects.surprises');
      for (const each of shown) {
        const now = surprise?.id === each.id ? surprise : null;
        if (now) {
          each.at = now.at;
          each.opened = null;
        }
        if (now?.stage === 'coming') each.age = 0;
        else each.age += seconds;
        if (each.opened !== null && (each.opened += seconds) > (each.made.opensSeconds ?? 0)) {
          each.opened = null;
          each.there = 0;
        }
        const towards = (from: number, on: boolean) => MathUtils.clamp(from + (on ? seconds / intoSeconds : -seconds / awaySeconds), 0, 1);
        each.there = towards(each.there, now?.stage === 'here' || each.opened !== null);
        each.warning = towards(each.warning, now?.stage === 'coming');
        each.made.object.visible = each.there > 0 || each.warning > 0;
        if (each.made.object.visible) each.made.draw({ ...each, time, seconds, camera, calm: settings().calm });
      }
    },
    dispose() {
      disposeAll(object);
      object.removeFromParent();
    },
  };
}
