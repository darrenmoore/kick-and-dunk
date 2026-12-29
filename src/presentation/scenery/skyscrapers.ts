import {
  AdditiveBlending, BufferGeometry, Color, DataArrayTexture, DoubleSide, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Mesh, RepeatWrapping, ShaderMaterial, Vector4,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { halfWidthAt, farSide } from './shared/backdrop.ts';
import { drawn, ORDER, repeatable } from './shared/build.ts';
import { diorama, EYE, type Faces, lensOf } from './shared/diorama.ts';
import { AVENUE, buildCity, KINDS } from './shared/metropolis.ts';

const CELLS = 32;
const DOTS = 16;
/** How long the city shows pictures after a goal. The match's own confetti hides much of it for the first 2.5 seconds. */
const PARTY_SECONDS = 9.5;
/**
 * Where the pictures are, in metres beside the fence: from the middle, from the horizon, and how large. Those on the near roofs show in
 * every camera, clear of the score, the puppy and the big screen. The ones on the towers are for who sees the whole pitch.
 */
const PICTURES = [
  { at: [-4.1, -1.6, 0.9], shows: 'star', onTowers: false },
  { at: [4.75, -1.66, 0.8], shows: 'ball', onTowers: false },
  { at: [7.5, 0.42, 0.82], shows: 'star', onTowers: true },
  { at: [14.5, -0.1, 0.9], shows: 'heart', onTowers: true },
] as const;
const DRAWN = ['star', 'ball', 'heart'] as const;
/** Metres away where the towers start. */
const TOWERS = 420;
/** Room round a picture for its rim, as a share of its size. */
const RIM = 1.25;

/** Every kind of window in red, how brightly it is lit in green, a number of its own in blue, and light and shade on the wall in alpha. */
function windowPictures(): DataArrayTexture {
  const random = repeatable(5);
  const size = CELLS * DOTS;
  const data = new Uint8Array(size * size * 4 * KINDS.length);
  KINDS.forEach(({ name }, layer) => {
    const lit = { brick: 0.36, glass: 0.36, stone: 0.38, ribbons: 0.42, loft: 0.42 }[name];
    for (let row = 0; row < CELLS; row++) {
      // In an office a whole floor is lit, or none of it.
      const floor = random(0, 1);
      for (let column = 0; column < CELLS; column++) {
        const chance = name === 'ribbons' || name === 'glass' ? (floor < 0.55 ? lit * 1.5 : lit * 0.35) : lit;
        const light = random(0, 1) < chance ? random(150, 255) : random(0, 14);
        const seed = random(0, 255);
        for (let y = 0; y < DOTS; y++) {
          for (let x = 0; x < DOTS; x++) {
            let pane = false;
            let wall = 128;
            if (name === 'brick') {
              pane = x > 2 && x < 13 && y > 2 && y < 14;
              if (y < 3 && y > 0 && x > 2 && x < 13) wall = 176;
            } else if (name === 'glass') {
              pane = x > 0 && y > 1;
              wall = 150;
            } else if (name === 'stone') {
              pane = x > 5 && x < 13 && y > 3;
              wall = x < 3 ? 168 : x < 5 ? 100 : 120;
            } else if (name === 'ribbons') {
              pane = y > 4 && y < 13 && x > 0;
              wall = y < 2 ? 108 : 146;
            } else {
              pane = x > 1 && x < 15 && y > 1 && y < 14 && x !== 8 && y !== 8;
              if (y < 2) wall = 100;
            }
            const i = ((layer * size + row * DOTS + y) * size + column * DOTS + x) * 4;
            data[i] = pane ? 255 : 0;
            data[i + 1] = light;
            data[i + 2] = seed;
            data[i + 3] = wall;
          }
        }
      }
    }
  });
  const texture = new DataArrayTexture(data, size, size, KINDS.length);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** What the city shows after a goal, side by side: the picture itself in red, and with its rim in green. */
const partyPictures = () => {
  const map = drawn(256 * DRAWN.length, 256, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, 256 * DRAWN.length, 256);
    const outlines: Record<(typeof DRAWN)[number], () => void> = {
      star() {
        for (let i = 0; i < 10; i++) {
          const [angle, out] = [(i / 10) * Math.PI * 2, i % 2 ? 0.46 : 1.04];
          pen.lineTo(Math.sin(angle) * out, 0.06 - Math.cos(angle) * out);
        }
        pen.closePath();
      },
      ball: () => pen.arc(0, 0, 0.95, 0, 7),
      heart() {
        pen.moveTo(0, 0.95);
        pen.bezierCurveTo(-1.36, 0, -0.94, -1.02, -0.4, -0.91);
        pen.quadraticCurveTo(-0.09, -0.83, 0, -0.53);
        pen.quadraticCurveTo(0.09, -0.83, 0.4, -0.91);
        pen.bezierCurveTo(0.94, -1.02, 1.36, 0, 0, 0.95);
      },
    };
    DRAWN.forEach((name, i) => {
      pen.save();
      pen.translate(256 * i + 128, 128);
      pen.scale(128 / RIM, 128 / RIM);
      pen.lineJoin = 'round';
      pen.beginPath();
      outlines[name]();
      pen.lineWidth = 0.34;
      pen.fillStyle = pen.strokeStyle = '#00ff00';
      pen.stroke();
      pen.fillStyle = '#ffff00';
      pen.fill();
      if (name === 'ball') {
        // Its seams are in the colour of the rim.
        pen.strokeStyle = '#00ff00';
        pen.lineWidth = 0.13;
        pen.beginPath();
        pen.moveTo(-0.95, 0);
        pen.lineTo(0.95, 0);
        pen.moveTo(0, -0.95);
        pen.lineTo(0, 0.95);
        for (const side of [-1, 1]) {
          pen.moveTo(side * 0.62, 0.7);
          pen.quadraticCurveTo(side * 0.28, 0, side * 0.62, -0.7);
        }
        pen.stroke();
      }
      pen.restore();
    });
  });
  // They are looked up where neighbouring dots know nothing of each other, so there can be no smaller copies.
  map.generateMipmaps = false;
  map.minFilter = LinearFilter;
  return map;
};

/** Soft light round the lamps. */
function halos({ glows }: Faces): BufferGeometry {
  const [position, corner, color]: [number[], number[], number[]] = [[], [], []];
  for (const { at, size, ink } of glows) {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      position.push(...at);
      corner.push(x, y, size);
      color.push(ink.r, ink.g, ink.b);
    }
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('corner', new Float32BufferAttribute(corner, 3))
    .setAttribute('color', new Float32BufferAttribute(color, 3));
}

/** Skyscrapers as far as you can see, a river with a great bridge, and lights that show pictures at a goal. */
export default definePiece({
  label: 'Skyscrapers',
  settings: {
    brick: { kind: 'color', label: 'Brick', default: '#74243c' },
    stone: { kind: 'color', label: 'Stone', default: '#3d4c94' },
    glass: { kind: 'color', label: 'Glass', default: '#0f4a86' },
    slate: { kind: 'color', label: 'Steel', default: '#22336e' },
    roof: { kind: 'color', label: 'Roofs', default: '#2a3f80' },
    lamp: { kind: 'color', label: 'Lamps', default: '#ffd890' },
    gold: { kind: 'color', label: 'Gold', default: '#ffc24a' },
    windows: { kind: 'color', label: 'Windows', default: '#ffb63e' },
    haze: { kind: 'color', label: 'Far away, on the right', default: '#2f5cb4' },
    dusk: { kind: 'color', label: 'Far away, where the sun went', default: '#ff9a5c' },
    water: { kind: 'color', label: 'Water', default: '#1c4a94' },
  },
  build({ arena, settings, quality }) {
    const low = quality === 'low';
    const lens = lensOf(arena);
    const reach = halfWidthAt(arena, farSide(arena)) + 1.8;
    const faces = buildCity(lens, settings, low, reach);
    const ink = (color: string) => ({ value: new Color(color) });
    const uniforms = {
      windows: { value: windowPictures() }, party: { value: partyPictures() },
      pictures: { value: PICTURES.map(({ at: [x, y, size], shows, onTowers }) => new Vector4(x, y, size, DRAWN.indexOf(shows) + (onTowers ? 8 : 0))) },
      time: { value: 0 }, since: { value: 99 }, side: { value: 1 }, team: { value: new Color() },
      lamp: ink(settings.windows), haze: ink(settings.haze), dusk: ink(settings.dusk), water: ink(settings.water), gold: ink(settings.gold),
      zoom: { value: lens.zoom }, reach: { value: reach * 0.66 },
    };
    /** At a goal a wave of light goes through the city from that end, and leaves it dark with bright pictures. */
    const goal = `
      uniform float time, since, side, zoom, reach;
      float behind(float across) { return since * 19.0 - (reach - across * side); }
      float partyAt(float across, float late) {
        return smoothstep(0.0, 1.6, behind(across)) * (1.0 - smoothstep(${(PARTY_SECONDS - 1.9).toFixed(1)}, ${(PARTY_SECONDS - 0.4).toFixed(1)}, since + late));
      }
      // Lamps that take turns, one after another, all through the city.
      float running(float across) { return 0.5 + 0.5 * sin(across * 1.9 - side * since * 4.2); }`;
    const mesh = new Mesh(faces.build(), new ShaderMaterial({
      vertexColors: true, side: DoubleSide, uniforms,
      vertexShader: `
        ${goal}
        attribute vec3 pane;
        varying vec3 ink;
        varying vec3 cell;
        varying vec3 at;
        void main() {
          ink = color;
          cell = pane;
          at = position;
          vec3 place = position;
          if (pane.z < -6.5) {
            // People and washing. Whoever is alive jumps for joy at a goal.
            float joy = partyAt(position.x * zoom / -position.z, 0.0);
            place.x += max(0.0, pane.y) * sin(time * mix(2.6, 7.0, joy) + pane.x);
            place.y += max(0.0, -pane.y) * abs(sin(time * 2.7 + pane.x)) + 2.0 * joy * abs(sin(time * 5.0 + pane.x * 2.0));
          }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: `
        precision highp sampler2DArray;
        uniform sampler2DArray windows;
        uniform sampler2D party;
        uniform vec4 pictures[${PICTURES.length}];
        uniform vec3 lamp, haze, dusk, water, team, gold;
        ${goal}
        varying vec3 ink;
        varying vec3 cell;
        varying vec3 at;

        /** Whether this place is in a picture of light, and whether it is in one or its rim. */
        vec2 pictureAt(vec2 seen, float away) {
          vec2 found = vec2(0.0);
          for (int i = 0; i < ${PICTURES.length}; i++) {
            vec4 picture = pictures[i];
            if (picture.w > 7.5 && away < ${TOWERS.toFixed(1)}) continue;
            vec2 inside = (seen - picture.xy) / (picture.z * ${RIM.toFixed(2)});
            if (max(abs(inside.x), abs(inside.y)) < 1.0) {
              found = max(found, texture2D(party, vec2((mod(picture.w, 8.0) + 0.5 + inside.x * 0.5) / ${DRAWN.length.toFixed(1)}, 0.5 + inside.y * 0.5)).rg);
            }
          }
          return found;
        }

        void main() {
          float away = -at.z;
          float kind = cell.z;
          // Where this is in the picture, in metres beside the fence, from the middle and from the horizon.
          vec2 seen = vec2(at.x, at.y - ${EYE.toFixed(1)}) * zoom / away;
          float far = 1.0 - exp(-away / 2300.0);
          float street = exp(-at.y / 17.0);
          // The last of the sun is on the left, behind the bridge.
          vec3 air = mix(dusk, haze, smoothstep(-9.5, 0.5, seen.x));
          vec3 color;
          float glows = 0.0;
          float pane = 0.0;
          float seed = 0.5;
          if (kind > -0.5) {
            vec4 window = texture(windows, vec3(cell.xy / ${CELLS.toFixed(1)}, floor(kind + 0.5)));
            seed = window.b;
            pane = window.r;
            // The nearest towers are darkest, so that their windows shine.
            color = ink * (0.3 + 1.2 * window.a) * mix(0.66, 0.95, smoothstep(150.0, 1100.0, away));
            color = mix(color, air, far * 0.62);
            color += vec3(1.0, 0.42, 0.12) * street * 0.5;
            // Now and then somebody turns a lamp on or off.
            float turned = smoothstep(0.93, 0.97, sin(time * 0.11 + seed * 60.0));
            float light = window.g > 0.3 ? window.g * (1.0 - turned) : max(window.g, turned * 0.8);
            vec3 bulb = mix(lamp, seed > 0.92 ? vec3(0.5, 0.82, 1.0) : seed > 0.7 ? vec3(1.0, 0.86, 0.55) : lamp, 0.85);
            glows = pane * light;
            color = mix(color, mix(mix(ink * 0.25, air, 0.08 + 0.3 * far), bulb * 1.3, light), pane);
          } else if (kind > -1.5) {
            color = mix(ink, air, far * 0.72) + vec3(1.0, 0.42, 0.12) * street * 0.4;
          } else if (kind > -3.5) {
            color = ink;
            glows = 1.0;
          } else if (kind > -4.5) {
            // The river: sky, long soft waves, and lights that stretch towards us.
            float waves = sin(away * 0.09 + time * 0.8 + at.x * 0.01) * sin(away * 0.031 - time * 0.5 + at.x * 0.023);
            float bank = smoothstep(560.0, 1500.0, away + 90.0 * waves);
            color = mix(water, air, bank * 0.85 + 0.12 * waves);
            float lane = sin(seen.x * 17.0 + 0.6 * sin(away * 0.02 + time * 0.6)) + 0.6 * sin(seen.x * 41.0 - time * 0.2);
            float broken = 0.55 + 0.45 * sin(away * 0.13 + time * 1.5 + seen.x * 5.0);
            color += mix(gold, team, partyAt(seen.x, 0.0)) * smoothstep(0.55, 1.5, lane) * broken * (0.25 + 0.5 * bank);
          } else if (kind > -5.5) {
            float avenue = abs(mod(at.x + ${(AVENUE.every / 2).toFixed(1)}, ${AVENUE.every.toFixed(1)}) - ${(AVENUE.every / 2).toFixed(1)});
            color = mix(vec3(0.10, 0.12, 0.26), vec3(1.0, 0.62, 0.24), 0.45 * smoothstep(20.0, 8.0, avenue) + 0.25);
            color = mix(color, vec3(1.0, 0.86, 0.6), 0.6 * smoothstep(0.8, 0.2, abs(avenue - 7.0)) * step(0.5, fract(away / 14.0)));
            color = mix(color, air, far * 0.6);
          } else if (kind > -6.5) {
            // Roofs in broad sheets.
            vec2 sheet = fract(vec2(at.x, away) / vec2(9.0, 13.0));
            float seam = smoothstep(0.07, 0.03, min(sheet.x, 1.0 - sheet.x)) + 0.6 * smoothstep(0.07, 0.03, min(sheet.y, 1.0 - sheet.y));
            color = ink * (1.0 + 0.14 * seam + 0.08 * sin(floor(at.x / 9.0) * 2.4 + floor(away / 13.0) * 4.1));
            color = mix(color, air, far * 0.72);
          } else {
            color = ink;
          }

          float over = partyAt(seen.x, seed * 0.8);
          if (over > 0.0) {
            vec2 picture = pictureAt(seen, away);
            bool alive = kind < -6.5;
            // A deeper blue or pink than the team's own, so that it is still night.
            vec3 deep = mix(team, team * team, 0.6);
            // Everything goes dark, but some windows stay gold and some take the colour of the team.
            vec3 night = color * (alive ? 0.92 : mix(0.36, 0.62, max(pane, glows))) + deep * 0.035;
            if (kind > -0.5) night = mix(night, seed < 0.35 ? color * 1.05 : seed > 0.72 ? deep * 0.85 : night, glows);
            else if (glows > 0.5) night = mix(color, deep * 1.3, 0.55) * (0.6 + 0.75 * running(seen.x));
            // Drawn with rows of bulbs. On the towers the windows are the bulbs.
            vec2 bulb = fract(seen * 7.5) - 0.5;
            float shine = kind > -0.5 ? mix(0.42, 1.12, pane) : 0.72 + 0.42 * smoothstep(0.5, 0.15, length(bulb));
            vec3 show = mix(deep * (0.75 + 0.5 * sin((seen.x + seen.y) * 8.0 - time * 3.0) * 0.5 + 0.25), vec3(1.0, 0.83, 0.4), picture.r) * shine;
            night = mix(night, show, picture.g * (alive ? 0.25 : 0.94));
            // The front of the wave.
            float front = behind(seen.x);
            night += mix(deep, vec3(1.0, 0.8, 0.5), 0.35) * 0.55 * smoothstep(0.0, 1.0, front) * (1.0 - smoothstep(0.8, 4.0, front));
            color = mix(color, night, over);
          }
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.frustumCulled = false;
    // After everything that stands in front of it, but before the sky.
    mesh.renderOrder = ORDER.sky - 1;
    const object = diorama(arena).add(mesh);
    if (!low) {
      const shine = new Mesh(halos(faces), new ShaderMaterial({
        vertexColors: true, uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
        vertexShader: `
          ${goal}
          uniform vec3 team;
          attribute vec3 corner;
          varying vec3 ink;
          varying vec2 at;
          void main() {
            float across = position.x * zoom / -position.z;
            float joy = partyAt(across, 0.0);
            ink = mix(color, mix(team, team * team, 0.8), joy * 0.75) * mix(1.0, 0.45 + 0.95 * running(across), joy);
            at = corner.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(corner.xy * corner.z * (1.0 + 0.35 * joy), 0.0), 1.0);
          }`,
        fragmentShader: `
          varying vec3 ink;
          varying vec2 at;
          void main() {
            gl_FragColor = vec4(ink, 0.4 * max(0.0, exp(-dot(at, at) * 4.5) - 0.011));
            #include <colorspace_fragment>
          }`,
      }));
      shine.frustumCulled = false;
      shine.renderOrder = ORDER.behindFence - 4;
      object.add(shine);
    }
    return {
      object,
      update(seconds) {
        uniforms.time.value += seconds;
        uniforms.since.value += seconds;
      },
      onScore(side) {
        uniforms.since.value = 0;
        uniforms.side.value = side === 'right' ? 1 : -1;
        // Whoever scores at the right end defends the left one.
        uniforms.team.value.set(side === 'right' ? arena.colors.left : arena.colors.right);
      },
    };
  },
});
