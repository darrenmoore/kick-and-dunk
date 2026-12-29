import {
  AdditiveBlending, type BufferGeometry, CanvasTexture, Color, DataTexture, Float32BufferAttribute, InstancedMesh,
  type Material, Matrix4, MeshBasicMaterial, MeshToonMaterial, NearestFilter, PlaneGeometry, RedFormat, SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Place } from '../../../content/arena.ts';

/**
 * See-through things are drawn in this order, all before the see-through things on the pitch, such as
 * nets. The ground and the sky are solid and go last of the solid things, so that they are only worked out
 * where they show.
 */
export const ORDER = { ground: 40, sky: 50, behindFence: -6, fence: -5, onFence: -4, glow: -3 } as const;

/** The same numbers every time, so a skyline does not change shape on each visit. Looks only. */
export function repeatable(seed: number): (min: number, max: number) => number {
  let state = seed;
  return (min, max) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (max - min);
  };
}

export const mix = (a: string, b: string, amount: number): Color => new Color(a).lerp(new Color(b), amount);
export const css = (color: Color): string => `#${color.getHexString()}`;

/** One plain colour all over, so that many shapes can be joined into a single draw. */
export function painted(geometry: BufferGeometry, color: Color | string): BufferGeometry {
  const { r, g, b } = new Color(color);
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = plain.getAttribute('position').count;
  plain.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return plain;
}

export function joined(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return whole;
}

/** Flat bands of light and shade, like the players. Colours come from the shapes. */
export function toon(): MeshToonMaterial {
  const bands = new DataTexture(new Uint8Array([95, 95, 175, 255, 255]), 5, 1, RedFormat);
  bands.minFilter = bands.magFilter = NearestFilter;
  bands.needsUpdate = true;
  return new MeshToonMaterial({ vertexColors: true, gradientMap: bands });
}

export function drawn(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void, { crowded = false } = {}): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Thousands of little shapes on a big picture hold the graphics card up for longer than the processor needs for them.
  const pen = canvas.getContext('2d', { willReadFrequently: crowded });
  if (!pen) throw new Error('This browser cannot draw the scenery');
  draw(pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A soft round light. Stretch the plane it is on to make it a soft bar. */
export function glow(color = '#ffffff', strength = 1): MeshBasicMaterial {
  const map = drawn(128, 128, (pen) => {
    const light = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, amount] of [[0, 1], [0.15, 0.62], [0.35, 0.27], [0.65, 0.07], [1, 0]] as const) {
      light.addColorStop(at, `rgb(255 255 255 / ${amount})`);
    }
    pen.fillStyle = light;
    pen.fillRect(0, 0, 128, 128);
  });
  return new MeshBasicMaterial({
    map, color, opacity: strength, transparent: true, blending: AdditiveBlending, depthWrite: false, vertexColors: true,
  });
}

/** A flat plane with a colour of its own, for joining. Stands up facing +Z. */
export const plane = (width: number, height: number, color: Color | string = '#ffffff') =>
  painted(new PlaneGeometry(width, height), color);

interface Movement {
  uniforms?: Record<string, { value: number }>;
  /** Numbers of its own that each copy or point has, by attribute name. */
  attributes?: readonly string[];
}

/** Moves the points of a material's shapes. `code` changes `transformed` and can read `time`, in seconds. */
export function moving(material: Material, code: string, { uniforms = {}, attributes = [] }: Movement = {}): { value: number } {
  const time = { value: 0 };
  const all: Record<string, { value: number }> = { time, ...uniforms };
  const declared = [
    ...Object.keys(all).map((name) => `uniform float ${name};`),
    ...attributes.map((name) => `attribute float ${name};`),
  ].join('\n');
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, all);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${declared}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${code}`);
  };
  // Otherwise Three.js reuses the shader of a material that looks the same but moves differently.
  material.customProgramCacheKey = () => code;
  return time;
}

export function placeMatrix({ x, y, z, turn, size }: Place): Matrix4 {
  return new Matrix4().makeRotationY((turn * Math.PI) / 180).scale(new Vector3(size, size, size)).setPosition(x, y, z);
}

/** The same shape at every place, in one draw. */
export function atPlaces(geometry: BufferGeometry, material: Material, places: readonly Place[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, places.length);
  places.forEach((place, i) => mesh.setMatrixAt(i, placeMatrix(place)));
  return mesh;
}
