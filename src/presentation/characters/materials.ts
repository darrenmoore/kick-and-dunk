import {
  BackSide, Color, DataTexture, LinearFilter, MeshToonMaterial, RedFormat, ShaderMaterial, type Texture, Vector2,
} from 'three';
import { cfg } from '../../content/config.ts';
import { FACE_SIZE, faceShift } from './artwork.ts';
import type { FaceId } from './faces.ts';

const SHADES = 64;
const ramp = new DataTexture(new Uint8Array(SHADES), SHADES, 1, RedFormat);
ramp.minFilter = LinearFilter;
ramp.magFilter = LinearFilter;

const rim = { rimLeft: { value: new Color() }, rimRight: { value: new Color() }, rimStrength: { value: 0 } };

const lineLook = {
  line: { value: new Color() }, tint: { value: 0 }, width: { value: 0 }, minScreen: { value: 0 }, sink: { value: 0 },
};

/** Pushes the back of every shape out a little, so it shows as a line around the front. */
const createOutline = () => new ShaderMaterial({
  side: BackSide,
  uniforms: lineLook,
  vertexShader: `
    #include <skinning_pars_vertex>
    attribute vec3 color;
    uniform float width;
    uniform float minScreen;
    uniform float sink;
    varying vec3 vColor;
    void main() {
      vColor = color;
      vec3 transformed = position;
      vec3 objectNormal = normal;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      vec4 at = modelViewMatrix * vec4(transformed, 1.0);
      float screenHeight = 2.0 * (projectionMatrix * at).w / projectionMatrix[1][1];
      at.xyz += normalize(normalMatrix * objectNormal) * max(width, minScreen * screenHeight);
      gl_Position = projectionMatrix * at;
      // Without this, a line lying almost on the skin comes and goes as a row of dots.
      vec4 deeper = projectionMatrix * vec4(at.xy, at.z - sink, 1.0);
      gl_Position.z = deeper.z * gl_Position.w / deeper.w;
    }`,
  fragmentShader: `
    uniform vec3 line;
    uniform float tint;
    varying vec3 vColor;
    void main() {
      gl_FragColor = vec4(line + vColor * tint, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const outline = createOutline();
/** For bodies in one piece. With one for both, the card would have to change shaders for every ball between the players. */
const outlineInOne = createOutline();

// Taken back when a model goes, because a new material costs a shader compile: the character tool
// rebuilds the model on every slider step.
const spare: Toon[] = [];

/** `face` slides the first face in the picture along to another one. */
interface Toon { toon: MeshToonMaterial; face: { value: Vector2 } }

function createToon(): Toon {
  const face = { value: new Vector2() };
  const toon = new MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  toon.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, rim, { face });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 face;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        if (uv.x < ${FACE_SIZE[0].toFixed(4)} && uv.y > ${(1 - FACE_SIZE[1]).toFixed(4)}) vMapUv += face;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimLeft, rimRight;\nuniform float rimStrength;')
      .replace('#include <opaque_fragment>', `
        // In strong light red and green reach their limit before blue does, and pale skin would come out yellow. So from there on
        // everything gets nearer to its own colour as it was painted.
        float most = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        vec3 paint = diffuseColor.rgb / max(0.001, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
        if (most > 1.0) outgoingLight = mix(outgoingLight / most, paint, smoothstep(1.0, 1.3, most));
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += mix(rimLeft, rimRight, smoothstep(-0.5, 0.5, normal.x)) * rimStrength * (diffuseColor.rgb + 0.15) * smoothstep(0.55, 0.8, edge);
        #include <opaque_fragment>`);
  };
  return { toon, face };
}

/** Light along the edges of every player, one colour from the left of the picture and one from the right. */
export function setRim({ left, right, strength }: { left: string; right: string; strength: number }) {
  rim.rimLeft.value.set(left);
  rim.rimRight.value.set(right);
  rim.rimStrength.value = strength;
}

function readLook() {
  const look = cfg('characters.look');
  const { shadow, middle, middleFrom, lightFrom } = look.shading;
  const data = ramp.image.data as Uint8Array;
  for (let i = 0; i < SHADES; i++) {
    const facing = (i / (SHADES - 1)) * 2 - 1;
    data[i] = 255 * (facing > lightFrom ? 1 : facing > middleFrom ? middle : shadow);
  }
  ramp.needsUpdate = true;
  setRim(look.rim);
  lineLook.line.value.set(look.outline.color);
  lineLook.tint.value = look.outline.tint;
  lineLook.width.value = look.outline.width;
  lineLook.minScreen.value = look.outline.minScreen;
  lineLook.sink.value = look.outline.sink;
}

export interface Materials {
  toon: MeshToonMaterial;
  outline: ShaderMaterial;
  setFace(id: FaceId): void;
  release(): void;
}

/** `map` stays the caller's to dispose. Puts the light along the edges back to the usual, so call setRim() afterwards. `inOne`: for a body in one piece. */
export function takeMaterials(map: Texture, inOne = false): Materials {
  readLook();
  const taken = spare.pop() ?? createToon();
  const { toon, face } = taken;
  toon.map = map;
  face.value.set(0, 0);
  return {
    toon,
    outline: inOne ? outlineInOne : outline,
    setFace: (id) => void face.value.set(...faceShift(id)),
    release() {
      toon.map = null;
      spare.push(taken);
    },
  };
}
