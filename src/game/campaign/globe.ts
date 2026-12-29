import {
  AdditiveBlending, BackSide, type BufferGeometry, CanvasTexture, Color, Euler, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  Quaternion, Raycaster, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import type { Country } from '../../content/country.ts';
import { cfg } from '../../content/config.ts';
import { disposeAll } from '../../presentation/arena/dispose.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { createEffectPlayer } from '../../presentation/library/effect_player.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { addLights } from '../../presentation/lighting.ts';
import { glow, joined, moving, painted, repeatable, toon } from '../../presentation/scenery/shared/build.ts';
import { createViewport } from '../../presentation/viewport.ts';
import { ball, box, cone, post } from './blocks.ts';
import { ISLAND, LANDS, SNOW_FROM } from './lands.ts';
import { placeCalled } from './place.ts';
import { createPlane } from './plane.ts';
import { stampPicture } from './stamp.ts';

export type PlaceState = 'won' | 'open' | 'locked';

const UP = new Vector3(0, 1, 0);

/** East and north in radians, and the way there from the middle of the world. North is up and 0 degrees east looks at the camera. */
const spotOf = ({ map }: Pick<Country, 'map'>) => ({ east: (map.x - 0.5) * Math.PI * 2, north: (0.5 - map.y) * Math.PI });
const wayTo = ({ east, north }: { east: number; north: number }) => new Vector3(Math.cos(north) * Math.sin(east), Math.sin(north), Math.cos(north) * Math.cos(east));

/** Turns something that stands on the top of a ball so that it stands there instead, with its front to the south, where the camera is. */
const standing = ({ east, north }: { east: number; north: number }) => new Quaternion().setFromEuler(new Euler(Math.PI / 2 - north, east, 0, 'YXZ'));

/** The whole world, flat: `painted` for the eye and `raised`, white where there is land. */
function drawWorld(countries: readonly Country[], quality: Quality) {
  const high = quality === 'low' ? 1024 : 2048;
  const wide = high * 2;
  const sheet = (width: number, height: number) => {
    const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
    if (!pen) throw new Error('This browser cannot draw the world');
    return pen;
  };
  const trace = (pen: CanvasRenderingContext2D, shape: readonly (readonly [number, number])[], width: number) => {
    pen.beginPath();
    for (const [east, north] of shape) pen.lineTo((east / 360 + 0.5) * width, (0.5 - north / 180) * (width / 2));
    pen.closePath();
  };
  // Round corners everywhere, as if cut out of foam.
  const round = 0.0042;
  const islands = countries.map(spotOf).filter(({ east, north }) => !LANDS.some(({ shape }) => isInside(shape, MathUtils.radToDeg(east), MathUtils.radToDeg(north))))
    .map(({ east, north }) => ({ ...ISLAND, shape: Array.from({ length: 20 }, (_, i) => {
      const turn = (i / 20) * Math.PI * 2;
      const reach = (ISLAND.across / 2) * (1 + 0.12 * Math.sin(turn * 3 + 1));
      return [MathUtils.radToDeg(east) + (Math.cos(turn) * reach) / Math.cos(north), MathUtils.radToDeg(north) + Math.sin(turn) * reach] as const;
    }) }));
  const lands = [...LANDS, ...islands];

  const pen = sheet(wide, high);
  const sea = pen.createLinearGradient(0, 0, 0, high);
  for (const [at, color] of [[0, '#7fe3ff'], [0.25, '#2fb4ff'], [0.5, '#1f94fb'], [0.75, '#2a86f5'], [1, '#6fd0ff']] as const) sea.addColorStop(at, color);
  pen.fillStyle = sea;
  pen.fillRect(0, 0, wide, high);
  pen.lineJoin = pen.lineCap = 'round';
  // Bands of shallow water, then sand, then the land.
  for (const [width, color] of [[0.03, 'rgb(90 214 255 / 45%)'], [0.02, 'rgb(150 236 255 / 70%)'], [0.0105, '#fff0b8']] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = width * wide;
    for (const { shape } of lands) {
      trace(pen, shape, wide);
      pen.stroke();
    }
  }
  for (const { shape, color, dark } of lands) {
    trace(pen, shape, wide);
    pen.save();
    pen.fillStyle = pen.strokeStyle = color;
    pen.lineWidth = round * wide;
    pen.stroke();
    pen.fill();
    pen.clip();
    // Fields in a darker shade.
    const luck = repeatable(shape.length * 31 + (shape[0]?.[0] ?? 0));
    const [easts, norths] = [shape.map(([east]) => east), shape.map(([, north]) => north)];
    pen.fillStyle = dark;
    pen.globalAlpha = 0.55;
    for (let i = 0; i < 26; i++) {
      const east = luck(Math.min(...easts), Math.max(...easts)), north = luck(Math.min(...norths), Math.max(...norths));
      pen.beginPath();
      pen.ellipse((east / 360 + 0.5) * wide, (0.5 - north / 180) * high, luck(0.004, 0.014) * wide, luck(0.003, 0.008) * wide, luck(0, 3), 0, Math.PI * 2);
      pen.fill();
    }
    pen.restore();
  }
  pen.fillStyle = '#f6fcff';
  const icy = (from: number, to: number, wobble: number) => {
    pen.beginPath();
    pen.moveTo(0, to * high);
    for (let i = 0; i <= 72; i++) pen.lineTo((i / 72) * wide, (from + Math.sin((i / 72) * Math.PI * 2 * 7) * wobble) * high);
    pen.lineTo(wide, to * high);
    pen.fill();
  };
  icy(0.5 - SNOW_FROM.south / 180, 1, 0.012);
  icy(0.5 - SNOW_FROM.north / 180, 0, 0.006);

  const small = 512;
  const raised = sheet(small, small / 2);
  raised.filter = 'blur(2px)';
  raised.lineJoin = 'round';
  raised.fillStyle = raised.strokeStyle = '#fff';
  raised.lineWidth = round * small;
  for (const { shape } of lands) {
    trace(raised, shape, small);
    raised.stroke();
    raised.fill();
  }
  raised.fillRect(0, (0.5 - SNOW_FROM.south / 180) * (small / 2), small, small);
  const { data } = raised.getImageData(0, 0, small, small / 2);
  /** From 0 in the sea to 1 on land. `across` and `down` run from 0 to 1. */
  const height = (across: number, down: number) => (data[(Math.min(small / 2 - 1, Math.floor(down * small / 2)) * small + (Math.floor(across * small) % small)) * 4 + 3] ?? 0) / 255;
  const map = new CanvasTexture(pen.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return { map, height };
}

function isInside(shape: readonly (readonly [number, number])[], east: number, north: number): boolean {
  let inside = false;
  shape.forEach(([x, y], i) => {
    const [px, py] = shape[(i || shape.length) - 1] ?? [x, y];
    if (y > north !== py > north && east < ((px - x) * (north - y)) / (py - y) + x) inside = !inside;
  });
  return inside;
}

/** The ball itself, with the land a little higher than the sea, puffy like a cushion. */
function buildWorld(countries: readonly Country[], quality: Quality) {
  const { radius } = cfg('tour.map');
  const { map, height } = drawWorld(countries, quality);
  const geometry = new SphereGeometry(radius, quality === 'low' ? 144 : 240, quality === 'low' ? 72 : 120);
  const [position, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).multiplyScalar(1 + 0.022 * MathUtils.smoothstep(height(uv.getX(i), 1 - uv.getY(i)), 0.15, 0.85));
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  // Three.js has 0 degrees east at +X.
  geometry.rotateY(-Math.PI / 2);
  const skin = toon();
  Object.assign(skin, { map, vertexColors: false });
  const world = new Mesh(geometry, skin);
  world.receiveShadow = true;
  return { world, height };
}

/** Trees, hills, boats and a whale, wherever there is room, all in one. */
function buildLittleThings(countries: readonly Country[], height: (across: number, down: number) => number): BufferGeometry {
  const { radius } = cfg('tour.map');
  const luck = repeatable(11);
  const taken = countries.map((country) => wayTo(spotOf(country)));
  const parts: BufferGeometry[] = [];
  const stand = (east: number, north: number, lift: number, pieces: BufferGeometry[]) => {
    const spot = new Matrix4().makeRotationFromQuaternion(standing({ east, north })).multiply(new Matrix4().makeTranslation(0, radius * (1 + lift), 0));
    parts.push(...pieces.map((piece) => piece.applyMatrix4(spot)));
  };
  for (let i = 0; i < 900 && parts.length < 330; i++) {
    const across = luck(0, 1), down = Math.acos(luck(-0.86, 0.96)) / Math.PI;
    const [east, north] = [(across - 0.5) * Math.PI * 2, (0.5 - down) * Math.PI];
    const near = taken.some((way) => way.angleTo(wayTo({ east, north })) < 0.3);
    const here = height(across, down);
    if (near) continue;
    if (here > 0.97) {
      const size = luck(0.8, 1.35);
      const snowy = Math.abs(north) > 1.05;
      if (i % 5 === 0) stand(east, north, 0.018, [cone(0.24 * size, 0.36 * size, '#8d86d8', { sides: 7 }), cone(0.11 * size, 0.165 * size, '#ffffff', { y: 0.2 * size, sides: 7 })]);
      else if (snowy) stand(east, north, 0.018, [cone(0.11 * size, 0.3 * size, '#3fae8e', { sides: 7 }), cone(0.07 * size, 0.14 * size, '#ffffff', { y: 0.18 * size, sides: 7 })]);
      else stand(east, north, 0.018, [post(0.03, 0.12, '#8a5a3a', { sides: 6 }), ball(0.12 * size, i % 2 ? '#2fb457' : '#58cf4a', { y: 0.2 * size })]);
    } else if (here < 0.01 && i % 17 === 0) {
      const turn = luck(-0.6, 0.6);
      stand(east, north, 0, [box(0.34, 0.09, 0.14, i % 2 ? '#ff5a4d' : '#ffb02e', { turn }), post(0.012, 0.42, '#7a4a24', { sides: 5 }), cone(0.17, 0.34, '#ffffff', { y: 0.12, sides: 3, deep: 0.35, turn })]);
    }
  }
  for (const [east, north] of [[-38, 36], [80, -14], [-120, 10]] as const) {
    stand(MathUtils.degToRad(east), MathUtils.degToRad(north), -0.01, [
      ball(0.3, '#4a62d8', { wide: 1.45, high: 0.75, y: 0.02 }), ball(0.27, '#dff2ff', { wide: 1.35, high: 0.6, x: 0.05, y: -0.03, z: 0.03 }),
      cone(0.13, 0.26, '#4a62d8', { x: -0.5, y: 0.06, lean: 0.9, deep: 1.7, sides: 8 }), ball(0.03, '#14162a', { x: 0.3, y: 0.08, z: 0.21 }),
      post(0.025, 0.2, '#bff0ff', { top: 0.045, x: 0.08, y: 0.2, sides: 6 }), ball(0.06, '#e8fbff', { x: 0.03, y: 0.43 }), ball(0.06, '#e8fbff', { x: 0.14, y: 0.42 }),
    ]);
  }
  return joined(parts);
}

/** Somewhere she has not been yet: the shape of what is there, dark and shining, with a light that runs up it. */
const createMystery = () => new ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: `
    varying vec3 vNormal, vView; varying float vHigh;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal); vView = normalize(-at.xyz); vHigh = position.y;
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `
    uniform float time; varying vec3 vNormal, vView; varying float vHigh;
    void main() {
      float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.7);
      float light = max(0.0, dot(normalize(vNormal), normalize(vec3(-0.4, 0.8, 0.5))));
      vec3 color = mix(vec3(0.12, 0.03, 0.42), vec3(0.42, 0.12, 0.92), clamp(vHigh / 1.8, 0.0, 1.0) * 0.6 + light * 0.4);
      color += mix(vec3(0.1, 0.75, 1.0), vec3(1.0, 0.35, 0.9), clamp(vHigh / 1.6, 0.0, 1.0)) * edge * 0.85;
      float band = fract(vHigh * 0.3 - time * 0.3);
      color += vec3(0.75, 0.9, 1.0) * smoothstep(0.1, 0.0, abs(band - 0.5)) * 0.75;
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Light round the edge of the world and one bright spot on it, like a polished toy. */
const createPolish = () => new ShaderMaterial({
  transparent: true, blending: AdditiveBlending, depthWrite: false,
  vertexShader: `
    varying vec3 vNormal, vView;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal); vView = normalize(-at.xyz);
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `
    varying vec3 vNormal, vView;
    void main() {
      vec3 n = normalize(vNormal);
      float edge = pow(1.0 - max(0.0, dot(n, normalize(vView))), 2.6);
      vec3 color = mix(vec3(0.15, 0.75, 1.0), vec3(1.0, 0.35, 0.95), smoothstep(-0.7, 0.7, n.x)) * edge * 0.8;
      float shine = max(0.0, dot(n, normalize(vec3(-0.62, 0.5, 0.75))));
      color += vec3(1.0) * (smoothstep(0.984, 0.992, shine) * 0.2 + pow(shine, 30.0) * 0.12);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** The same shape with one direction at each corner, or the dark line round it would be torn open there. */
function withoutCorners(geometry: BufferGeometry): BufferGeometry {
  const soft = geometry.clone();
  const [position, normal] = [soft.getAttribute('position'), soft.getAttribute('normal')];
  const sums = new Map<string, Vector3>();
  const at = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((each) => Math.round(each * 500)).join();
  const one = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const sum = sums.get(at(i));
    one.fromBufferAttribute(normal, i);
    if (sum) sum.add(one);
    else sums.set(at(i), one.clone());
  }
  for (let i = 0; i < position.count; i++) {
    one.copy(sums.get(at(i)) ?? one).normalize();
    normal.setXYZ(i, one.x, one.y, one.z);
  }
  return soft;
}

/** Dots along the way from one place to the next, just over the ground. */
function routeBetween(from: Vector3, to: Vector3, radius: number): Vector3[] {
  const angle = from.angleTo(to);
  const count = Math.max(4, Math.round((angle * radius) / 0.42));
  const axis = from.clone().cross(to).normalize();
  // Nothing under the places themselves.
  return Array.from({ length: count }, (_, i) => 0.16 + ((i + 0.5) / count) * (angle - 0.32))
    .map((along) => from.clone().applyAxisAngle(axis, along).multiplyScalar(radius * (1.03 + 0.05 * Math.sin((along / angle) * Math.PI))));
}

export interface GlobeSetup {
  countries: readonly Country[];
  quality: Quality;
  state(id: string): PlaceState;
  /** Where the plane starts from: a country, or home before the first one. */
  at: string;
  color: string;
  /** She has won the cup, and her plane shows it. */
  champion: boolean;
}

/**
 * The world as a bright toy that turns to wherever she wants to go, with something standing in every place and her team's plane.
 * Draws into `container` until disposed of.
 */
export function createGlobe(container: HTMLElement, { countries, quality, state, at, color, champion }: GlobeSetup) {
  const viewport = createViewport(container, drawFrame, { keepsUp: true });
  viewport.setQuality(quality);
  const { scene, camera } = viewport;
  const { radius } = cfg('tour.map');
  addLights(scene, { sky: '#ffffff', ground: '#8a6bff', skyStrength: 1.7, sun: '#fff4d8', sunStrength: 1.9, sunFrom: { x: -5, y: 13, z: 10 } }, radius * 1.6);

  const turning = new Group();
  scene.add(turning);
  const { world, height } = buildWorld(countries, quality);
  const paint = toon();
  const littleThings = new Mesh(buildLittleThings(countries, height), paint);
  const polish = new Mesh(new SphereGeometry(radius * 1.024, 64, 48), createPolish());
  polish.renderOrder = 3;
  turning.add(world, littleThings);
  const halo = new Sprite(new SpriteMaterial({ map: glow('#ffffff').map, color: '#7a5cff', blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.85 }));
  halo.scale.setScalar(radius * 4.4);
  halo.position.z = -radius;
  scene.add(polish, halo);

  const clouds = new Group();
  const luck = repeatable(4);
  const puff = joined([ball(0.34, '#ffffff'), ball(0.26, '#ffffff', { x: 0.33, y: -0.05 }), ball(0.23, '#ffffff', { x: -0.32, y: -0.06 }), ball(0.22, '#f0e8ff', { x: 0.1, y: -0.12, z: 0.14 })]);
  const ways = countries.map((country) => wayTo(spotOf(country)));
  const airy = Array.from({ length: 22 }, (_, i) => ({ east: (i / 22) * Math.PI * 2 + luck(-0.2, 0.2), north: luck(-0.75, 0.95) }))
    .filter((spot) => ways.every((way) => way.angleTo(wayTo(spot)) > 0.52));
  const cloud = new InstancedMesh(puff, paint, airy.length);
  for (const [i, spot] of airy.entries()) {
    cloud.setMatrixAt(i, new Matrix4().compose(wayTo(spot).multiplyScalar(radius * 1.17), standing(spot), new Vector3().setScalar(luck(0.75, 1.25)).multiply(new Vector3(1, 0.62, 1))));
  }
  cloud.castShadow = true;
  cloud.frustumCulled = false;
  clouds.add(cloud);
  turning.add(clouds);

  const mystery = createMystery();
  const edge = new MeshBasicMaterial({ color: '#2a1259', side: BackSide });
  moving(edge, 'transformed += normal * 0.028;');
  const effects = createEffectPlayer(scene, quality);

  const spots = countries.map((country) => {
    const spot = spotOf(country);
    const way = wayTo(spot);
    const look = placeCalled(country.flag);
    const group = new Group();
    group.position.copy(way).multiplyScalar(radius * 1.015);
    group.quaternion.copy(standing(spot));
    const geometry = look.build();
    const model: Mesh = new Mesh(geometry, paint);
    model.castShadow = true;
    const line = new Mesh(withoutCorners(geometry), edge);
    const light = new Sprite(new SpriteMaterial({ map: halo.material.map, color: '#b05cff', blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }));
    light.scale.setScalar(3.4);
    light.position.y = 0.8;
    const toy = new Group().add(model, line);
    group.add(toy, light);
    turning.add(group);
    const stamp = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false }));
    stamp.scale.setScalar(0);
    stamp.position.set(0.95, 1.75, 0.2);
    stamp.renderOrder = 6;
    group.add(stamp);
    // Drawn by the browser from the same shapes as in the passport.
    const picture = new Image();
    picture.onload = () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
      canvas.getContext('2d')?.drawImage(picture, 0, 0, 256, 256);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      stamp.material.map = map;
      stamp.material.needsUpdate = true;
    };
    picture.src = `data:image/svg+xml,${encodeURIComponent(stampPicture(country, { size: 256 }))}`;
    return { id: country.id, way, group, toy, model, light, stamp, shown: undefined as PlaceState | undefined, sincePop: 9, sinceStamp: 9, size: 1 };
  });
  type Spot = (typeof spots)[number];
  const spotCalled = (id: string): Spot | undefined => spots.find((each) => each.id === id);

  /** `pops` for one that changes while she is looking. */
  function show(spot: Spot, pops: boolean) {
    const now = state(spot.id);
    if (now === spot.shown) return;
    const stamped = now === 'won' && spot.shown !== 'won';
    spot.shown = now;
    spot.model.material = now === 'locked' ? mystery : paint;
    spot.light.visible = now === 'locked';
    if (pops) spot.sincePop = 0;
    if (stamped) spot.sinceStamp = pops ? 0 : 9;
  }

  const home = spotCalled(at) ?? spots[0];
  if (!home) throw new Error('There is no country in content/tour/ to go to');
  let here = home;
  let from = home;
  let chosen = home;
  let peeking: { spot: Spot; left: number } | undefined;
  let sinceStart = Infinity;
  let arrived: (() => void) | undefined;
  const flying = () => sinceStart < flightSeconds();
  const flightSeconds = () => Math.max(0.7, cfg('tour.map.flySeconds') * MathUtils.clamp(from.way.angleTo(here.way) / 1.6, 0.45, 1.25));

  const plane = createPlane(color, { champion });
  turning.add(plane.object);

  // The whole way round, in order: gold where she has been, and white and faint where it goes on.
  const start = spotCalled(cfg('tour.home')) ?? spots.at(-1) ?? home;
  const legs = spots.map((spot, i) => ({ to: spot, dots: routeBetween((i ? spots[i - 1] : start)?.way ?? start.way, spot.way, radius) }));
  const dots = new InstancedMesh(painted(new SphereGeometry(0.075, 8, 6), '#ffffff'), new MeshBasicMaterial(), legs.reduce((sum, leg) => sum + leg.dots.length, 0));
  dots.frustumCulled = false;
  turning.add(dots);
  const matrix = new Matrix4();
  const tint = new Color();

  function drawRoute(age: number) {
    let i = 0;
    for (const { to, dots: leg } of legs) {
      const been = to.shown !== 'locked';
      // As she flies there for the first time, each one lights up as the plane goes over it.
      const share = been && to === here && flying() && from !== to ? sinceStart / flightSeconds() : 1;
      leg.forEach((dot, nth) => {
        const lit = been && nth / leg.length <= share;
        const size = lit ? 1 + 0.35 * Math.max(0, Math.sin(age * 2.4 - nth * 0.55)) * (to === chosen ? 1 : 0) : 0.62;
        dots.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(dot));
        dots.setColorAt(i, tint.set(lit ? '#ffd23f' : '#8fdcff'));
        i++;
      });
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
  }

  const pointer = new Raycaster();
  const facing = new Quaternion();
  const wanted = new Quaternion();
  const looking = home.way.clone();
  /** The turn that puts a place on the front of the ball, a little below the top, with north up. */
  function turnFor(way: Vector3, into: Quaternion) {
    const north = Math.asin(MathUtils.clamp(way.y, -1, 1));
    const east = Math.atan2(way.x, way.z);
    into.setFromEuler(new Euler(north - MathUtils.degToRad(cfg('tour.map.stand')), 0, 0)).multiply(new Quaternion().setFromAxisAngle(UP, -east));
  }

  let age = 0;
  const target = new Vector3();
  const axis = new Vector3();
  const side = new Vector3();

  /** Where the plane wants to be: on its way over, or round and round above where it is. */
  function planeSpot(into: Vector3) {
    const { flyHeight, circle } = cfg('tour.map');
    const share = Math.min(1, sinceStart / flightSeconds());
    if (share < 1 && from !== here) {
      const eased = MathUtils.smootherstep(share, 0, 1);
      axis.copy(from.way).cross(here.way).normalize();
      const high = radius + circle.height + flyHeight * Math.sin(eased * Math.PI) * Math.min(1, from.way.angleTo(here.way));
      return into.copy(from.way).applyAxisAngle(axis, from.way.angleTo(here.way) * eased).multiplyScalar(high);
    }
    const turn = (isCalm() ? 0.6 : (age / circle.seconds) * Math.PI * 2);
    side.copy(UP).cross(here.way).normalize();
    axis.copy(here.way).cross(side);
    return into.copy(here.way).multiplyScalar(radius + circle.height + Math.sin(turn) * 0.1)
      .addScaledVector(side, Math.cos(turn) * circle.radius).addScaledVector(axis, Math.sin(turn) * circle.radius * 0.72);
  }

  function drawFrame(seconds: number) {
    age += seconds;
    const wasFlying = flying();
    sinceStart += seconds;
    if (wasFlying && !flying()) {
      const tell = arrived;
      arrived = undefined;
      tell?.();
    }
    plane.move(planeSpot(target), seconds, flying() ? 14 : 5);

    if (peeking && (peeking.left -= seconds) <= 0) peeking = undefined;
    const towards = peeking?.spot.way ?? (flying() ? target : chosen.way);
    const speed = 1 - Math.exp((-seconds * 4.2) / cfg('tour.map.turnSeconds') / (flying() ? 0.6 : 1));
    looking.lerp(side.copy(towards).normalize(), isCalm() ? 1 : speed).normalize();
    turnFor(looking, wanted);
    facing.copy(wanted);
    turning.quaternion.copy(facing);
    // To and fro, so that none ever comes to hang over a place.
    clouds.rotation.y = isCalm() ? 0 : Math.sin(age * 0.12) * 0.07;
    const time = mystery.uniforms.time;
    if (time) time.value = isCalm() ? 1.4 : age;

    for (const spot of spots) {
      spot.sincePop += seconds;
      spot.sinceStamp += seconds;
      const big = spot === (peeking?.spot ?? chosen) ? cfg('tour.map.landmarkSize') : spot.shown === 'locked' ? 0.78 : 0.86;
      spot.size += (big - spot.size) * (1 - Math.exp(-seconds * 9));
      // Squashed flat, up too far, and then as it should be.
      const pop = isCalm() ? 1 : springy(spot.sincePop / 0.75);
      const wobble = 1 + (1 - pop) * 0.5;
      spot.toy.scale.set(spot.size * wobble, spot.size * pop, spot.size * wobble);
      // It is drawn over everything, so not on the other side of the world.
      const stamped = spot.shown === 'won' && spot.stamp.material.map && side.copy(spot.way).applyQuaternion(turning.quaternion).z > 0.12;
      spot.stamp.scale.setScalar(stamped ? 0.98 * (1 + 1.6 * Math.max(0, 1 - spot.sinceStamp / 0.2)) * (spot === chosen ? 1.12 : 0.9) : 0);
      spot.light.material.opacity = 0.55 + (isCalm() ? 0 : 0.12 * Math.sin(age * 1.5));
    }
    drawRoute(isCalm() ? 0 : age);
    effects.update(seconds);
    aim();
  }

  function aim() {
    const { camera: { height: high, distance, fieldOfView } } = cfg('tour.map');
    camera.fov = fieldOfView;
    camera.near = 1;
    camera.far = 80;
    camera.position.set(0, high + 0.6, distance);
    camera.lookAt(0, high, 0);
    camera.updateProjectionMatrix();
  }

  /** Something goes off above a place, when it is in the picture. */
  function burst(id: string, spot: Spot, strength = 1) {
    if (isCalm()) return;
    turning.updateMatrixWorld(true);
    const where = spot.way.clone().multiplyScalar(radius + 0.7).applyMatrix4(turning.matrixWorld);
    effects.play(id, where, { color: '#ffd23f', strength });
  }

  for (const spot of spots) show(spot, false);
  for (const id of ['score-burst', 'star-ring']) effects.play(id, UP, { color: '#ffd23f', strength: 0 });
  effects.stop();
  drawFrame(0);

  return {
    ready: viewport.prepare(),
    /** Turns to a country. With `flies` the plane goes there as well, and `onArrive` tells when. */
    choose(id: string, { flies = true, onArrive }: { flies?: boolean; onArrive?(): void } = {}) {
      const spot = spotCalled(id);
      if (!spot) return;
      peeking = undefined;
      chosen = spot;
      if (!flies || spot === here) return void onArrive?.();
      from = here;
      here = spot;
      sinceStart = 0;
      arrived = onArrive;
    },
    /** A quick look at somewhere she cannot go yet. */
    peek(id: string) {
      const spot = spotCalled(id);
      if (!spot) return;
      peeking = { spot, left: cfg('tour.map.peekSeconds') };
      spot.sincePop = 0.25;
    },
    /** Whose landmark is at a point of the page, if any is. The world itself is in the way of what is behind it. */
    at(x: number, y: number): string | undefined {
      const box = viewport.canvas.getBoundingClientRect();
      pointer.setFromCamera(new Vector2(((x - box.x) / box.width) * 2 - 1, 1 - ((y - box.y) / box.height) * 2), camera);
      const [hit] = pointer.intersectObjects([world, ...spots.map(({ model }) => model)], false);
      return spots.find(({ model }) => model === hit?.object)?.id;
    },
    /** Looks again at how every place stands. What has changed since does so with a pop. */
    refresh() {
      for (const spot of spots) {
        const was = spot.shown;
        show(spot, true);
        if (was !== spot.shown) burst(spot.shown === 'won' ? 'star-ring' : 'score-burst', spot);
      }
    },
    dispose() {
      effects.dispose();
      plane.dispose();
      disposeAll(scene);
      mystery.dispose();
      edge.dispose();
      paint.dispose();
      viewport.dispose();
    },
  };
}
export type Globe = ReturnType<typeof createGlobe>;

/** From 0 up past 1 and back to it, for a share of the time. */
export function springy(share: number): number {
  if (share >= 1) return 1;
  return 1 - Math.exp(-share * 5.5) * Math.cos(share * 11);
}
