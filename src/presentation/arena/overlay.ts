import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Vector3,
} from 'three';
import type { Arena } from '../../content/arena.ts';
import { createWorld } from '../../simulation/world.ts';

interface Ink { color: string; fill: number }
// Faint for the walls, because the near one lies over the whole picture.
const WALL: Ink = { color: '#45dcff', fill: 0.05 };
const MOUTH: Ink = { color: '#3ddc84', fill: 0.4 };
const FRAME: Ink = { color: '#ffffff', fill: 0.3 };
const NET: Ink = { color: '#a8b4ff', fill: 0.15 };
const HOOP: Ink = { color: '#ffd23f', fill: 0.4 };
const BOARD: Ink = { color: '#ff5fae', fill: 0.3 };
const ELEMENT: Ink = { color: '#ff8a2f', fill: 0.3 };
const ROUND_PIECES = 32;
/** Metres. Further out than any arena, so the nearest point of an element is one of its corners. */
const FAR = 1000;

/** See-through shapes of what the ball will really hit and score in, for checking the picture against. */
export function buildShapeOverlay(arena: Arena): Group {
  const faces: number[] = [];
  const faceColors: number[] = [];
  const edges: number[] = [];
  const edgeColors: number[] = [];

  /** An upright or flat patch, given its corners in order. */
  function patch(ink: Ink, ...corners: Vector3[]) {
    const { r, g, b } = new Color(ink.color);
    const [first, ...rest] = corners;
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % corners.length] ?? corner;
      for (const { x, y, z } of [corner, next]) {
        edges.push(x, y, z);
        edgeColors.push(r, g, b, 1);
      }
    });
    rest.slice(1).forEach((corner, i) => {
      for (const { x, y, z } of [first, rest[i], corner].flatMap((point) => point ?? [])) {
        faces.push(x, y, z);
        faceColors.push(r, g, b, ink.fill);
      }
    });
  }
  const upright = (ink: Ink, a: { x: number; z: number }, b: { x: number; z: number }, bottom: number, top: number) =>
    patch(ink, new Vector3(a.x, bottom, a.z), new Vector3(b.x, bottom, b.z), new Vector3(b.x, top, b.z), new Vector3(a.x, top, a.z));

  const { shape: { walls, ends }, elements } = createWorld(arena);
  for (const { a, b } of walls) upright(WALL, a, b, 0, arena.walls.height);
  for (const { goal, frame, above, net, hoop, board } of ends) {
    upright(WALL, above.a, above.b, above.bottom, Math.max(above.bottom, arena.walls.height));
    for (const { a, b, radius } of frame) {
      // Flat shapes as wide as the round bars, facing down the pitch.
      const side = a.y === b.y ? new Vector3(0, radius, 0) : new Vector3(0, 0, radius);
      const [from, to] = [new Vector3(a.x, a.y, a.z), new Vector3(b.x, b.y, b.z)];
      patch(FRAME, from.clone().sub(side), to.clone().sub(side), to.clone().add(side), from.clone().add(side));
    }
    net.slice(1).forEach((to, i) => {
      const from = net[i] ?? to;
      const [z, far] = [goal.halfWidth, -goal.halfWidth];
      patch(NET, new Vector3(from.x, from.y, far), new Vector3(to.x, to.y, far), new Vector3(to.x, to.y, z), new Vector3(from.x, from.y, z));
    });
    upright(MOUTH, { x: goal.x, z: -goal.halfWidth }, { x: goal.x, z: goal.halfWidth }, 0, goal.height);
    upright(BOARD, board.a, board.b, board.bottom, board.top);
    patch(HOOP, ...Array.from({ length: ROUND_PIECES }, (_, i) => {
      const angle = (i / ROUND_PIECES) * Math.PI * 2;
      return new Vector3(hoop.x + Math.cos(angle) * hoop.radius, hoop.y, hoop.z + Math.sin(angle) * hoop.radius);
    }));
  }
  for (const { near, way, rules, top } of elements) {
    const corners = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([along, across]) =>
      near({ x: (way.x * along - way.z * across) * FAR, y: -FAR, z: (way.z * along + way.x * across) * FAR }));
    patch(ELEMENT, ...corners.map(({ x, z }) => new Vector3(x, top, z)));
    if (rules.solid) corners.forEach((corner, i) => upright(ELEMENT, corner, corners[(i + 1) % corners.length] ?? corner, corner.y, top));
  }

  const fill = new Mesh(
    coloured(faces, faceColors),
    new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, depthWrite: false }),
  );
  const lines = new LineSegments(
    coloured(edges, edgeColors),
    // Drawn through everything, or the net would hide the lines that matter most.
    new LineBasicMaterial({ vertexColors: true, transparent: true, depthTest: false }),
  );
  fill.renderOrder = 10;
  lines.renderOrder = 11;
  return new Group().add(fill, lines);
}

function coloured(position: number[], color: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 4));
  return geometry;
}
