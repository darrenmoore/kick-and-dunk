// Scratch: stills for the mini-games plan. Nothing here is the game.
import * as T from 'three';
import { savedArenas } from '../../src/content/arena_files.ts';
import { savedCharacters, savedCoach } from '../../src/content/character_files.ts';
import { createAnimator } from '../../src/presentation/animation/animator.ts';
import { clips, type ClipId } from '../../src/presentation/animation/clips.ts';
import { createArenaModel } from '../../src/presentation/arena/model.ts';
import type { FaceId } from '../../src/presentation/characters/faces.ts';
import { createCharacterModel } from '../../src/presentation/characters/model.ts';
import { addLights } from '../../src/presentation/lighting.ts';
import { footballPicture } from '../../src/presentation/match/football.ts';
import { createViewport } from '../../src/presentation/viewport.ts';

type P = [number, number, number];
const q = new URLSearchParams(location.search);
const id = q.get('scene') ?? 'penalty';
const vp = createViewport(document.querySelector('#game') as HTMLElement, () => {});
const { scene, camera } = vp;
const hud = document.querySelector('#hud') as HTMLElement;
const people = savedCharacters();
const steps = [0, 0.33, 0.66, 1].map((v) => v * 255);
const ramp = new T.DataTexture(new Uint8Array(steps.flatMap((v) => [v * 0.5 + 127, v * 0.5 + 127, v * 0.5 + 127, 255])), 4, 1);
ramp.needsUpdate = true;
const toon = (color: string) => new T.MeshToonMaterial({ color, gradientMap: ramp });
const flat = (color: string, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: T.DoubleSide, depthWrite: opacity === 1 });
const add = (g: T.BufferGeometry, m: T.Material, at: P, turn: P = [0, 0, 0]) => {
  const mesh = new T.Mesh(g, m); mesh.position.set(...at); mesh.rotation.set(...turn); mesh.castShadow = !(m instanceof T.MeshBasicMaterial); mesh.receiveShadow = mesh.castShadow; scene.add(mesh); return mesh;
};
const ballMap = footballPicture();
const ball = (at: P, r = 0.16) => add(new T.SphereGeometry(r, 40, 26), new T.MeshToonMaterial({ map: ballMap, gradientMap: ramp }), at, [0.6, 0.4, 0.3]);
const ring = (at: P, r: number, w: number, color: string, turn: P = [0, 0, 0], o = 1) => add(new T.RingGeometry(r - w, r, 48), flat(color, o), at, turn);
const FLOOR: P = [-Math.PI / 2, 0, 0];
const dots = (from: P, to: P, up: number, color: string, n = 14, size = 0.05, till = 1) => {
  for (let i = 1; i < n * till; i++) { const t = i / n; add(new T.SphereGeometry(size, 12, 8), flat(color), [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t]); }
};
function who(name: string, clip: ClipId, share: number, at: P, turn: number, { team = 'blue', role = 'player', face = 'happy', size = 1 }: { team?: string; role?: 'player' | 'keeper'; face?: FaceId; size?: number } = {}) {
  const c = people.find((p) => p.id === name) ?? savedCoach(name); if (!c) throw new Error(name);
  const m = createCharacterModel({ ...c, team, role });
  m.setPose(clips[clip].pose(share)); m.setFace(face);
  m.root.position.set(...at); m.root.rotation.y = turn; m.root.scale.setScalar(size); scene.add(m.root); return m;
}
/** An arena seen along its length: its pitch is turned a quarter, and its scenery hung behind the far goal. */
function along(arenaId: string, length: number, width: number, cam: { height: number; distance: number; fieldOfView: number }, { goals = true, leaveOut = [] as string[], behind = 0.6 } = {}) {
  const arena = savedArenas().find((a) => a.id === arenaId)!;
  const pitch = createArenaModel({ ...arena, hoop: { ...arena.hoop, turn: 0 }, pitch: { ...arena.pitch, length, width }, scenery: [], elements: [] });
  pitch.object.rotation.y = Math.PI / 2;
  if (!goals) pitch.object.remove(pitch.object.children[0]!);
  const back = createArenaModel({ ...arena, elements: [], camera: cam, pitch: { ...arena.pitch, length: width + 8, width: length + arena.goal.depth * 2 + behind }, scenery: arena.scenery.filter((s) => !['crowd', ...leaveOut].includes(s.piece)) });
  back.object.remove(back.object.children[0]!, back.object.children[1]!);
  scene.add(pitch.object, back.object);
  addLights(scene, { ...arena.light, sunFrom: { x: -4, y: 11, z: 9 } }, 14);
  pitch.update(0.1); back.update(0.1);
  return { arena, pitch, back, goalZ: -length / 2, hoop: [0, arena.hoop.height, -length / 2 + arena.hoop.reach] as P };
}
const look = (from: P, to: P, fov: number) => { camera.fov = fov; camera.near = 0.05; camera.far = 400; camera.position.set(...from); camera.lookAt(...to); camera.updateProjectionMatrix(); };

const two = (a: string, b: string) => `<div class=pill style="left:40px;translate:none;border-color:#45dcff"><small>P1</small>${a}</div><div class=pill style="left:auto;right:40px;translate:none;border-color:#ff3fb4">${b}<small>P2</small></div>`;
const scenes: Record<string, () => void> = {
  penalty() {
    const { goalZ } = along('sunset-city', 15, 13, { height: 2.6, distance: 6, fieldOfView: 50 });
    who('hoot', 'ready', 0.3, [0.1, 0, goalZ + 0.3], 0, { team: 'red', role: 'keeper', face: 'determined' });
    who('flash', 'kick', 0.2, [-0.75, 0, -0.5], Math.PI - 0.25);
    ball([0, 0.16, -1.5]);
    ring([1.05, 1.35, goalZ + 0.05], 0.4, 0.09, '#ffe14d'); ring([1.05, 1.35, goalZ + 0.05], 0.16, 0.16, '#ff3fb4');
    dots([0, 0.2, -1.6], [1.05, 1.35, goalZ + 0.1], 0.25, '#ffe14d', 16, 0.045);
    look([0.75, 2.05, 3.4], [0.15, 0.95, goalZ], 42);
    hud.innerHTML = '<div class=pill><small>FLASH</small><i class=y></i><i class=y></i><i class=n></i><i></i><i></i></div><div class=bar style="left:auto;right:50px;translate:none;bottom:40px"><b></b></div><div class=hint style="left:auto;right:50px;translate:none;bottom:96px;font-size:24px">Hold, and let go in the green!</div>';
  },
  goalie() {
    const { goalZ } = along('sunset-city', 15, 13, { height: 2.6, distance: 6, fieldOfView: 50 }, { goals: false });
    const z = -goalZ;
    for (const s of [-1, 1]) add(new T.CapsuleGeometry(0.085, 2, 4, 14), toon('#f4f1ff'), [s * 1.72, 1, z]);
    add(new T.CapsuleGeometry(0.085, 3.44, 4, 14), toon('#f4f1ff'), [0, 2, z], [0, 0, Math.PI / 2]);
    who('hoot', 'ready', 0.3, [-0.35, 0, z - 0.6], Math.PI, { role: 'keeper' });
    who('ruby', 'kick', 0.55, [0.6, 0, -1.4], 0, { team: 'red', face: 'determined' });
    who('tank', 'ready', 0.2, [-2.6, 0, -2.4], 0.2, { team: 'red' });
    who('ziggy', 'ready', 0.6, [3.1, 0, -2.8], -0.2, { team: 'red', face: 'cheeky' });
    const at: P = [1.0, 1.35, z - 0.5];
    ball([0.93, 1.35, z - 3], 0.17); dots([0.65, 0.2, -1], at, 0.35, '#ffffff', 16, 0.035, 0.62);
    ring(at, 0.46, 0.07, '#ffe14d'); ring(at, 0.3, 0.05, '#ff3fb4');
    look([0.2, 1.75, z + 2.5], [0.1, 0.95, 0], 46);
    hud.innerHTML = '<div class=pill><small>SAVES</small>4<small>BALL</small>6 / 10</div><div class=hint>Dive to the ring!</div>';
  },
  hoops() {
    const { hoop } = along('street-court', 13, 13, { height: 2.4, distance: 6, fieldOfView: 60 });
    who('sky', 'throw', 0.5, [-0.35, 0, 0.9], Math.PI - 0.12);
    ball([0.02, 3.35, -2.6], 0.17); dots([-0.2, 1.9, 0.6], hoop, 1.25, '#ffe14d', 18, 0.05);
    [[-0.35, 0.9, 1], [2.3, 0, 0.55], [-3, -0.9, 0.55]].forEach(([x, z, o]) => { ring([x!, 0.04, z!], 0.62, 0.1, '#45dcff', FLOOR, o); ring([x!, 0.04, z!], 0.42, 0.42, '#45dcff', FLOOR, o! * 0.35); });
    [[1.0, 1.6], [1.4, 1.75], [1.2, 1.3]].forEach(([x, z]) => ball([x!, 0.17, z!], 0.17));
    look([0.75, 0.85, 4.1], [0.05, 2.0, -4], 50);
    hud.innerHTML = '<div class=pill><small>TIME</small>0:37<small>HOOPS</small>9</div><div class=shout style="right:70px;top:150px">3 IN A ROW!</div><div class=hint>Let go in the green!</div>';
  },
  bowling() {
    const { goalZ } = along('river-lanterns', 18, 13, { height: 2.4, distance: 6, fieldOfView: 50 }, { goals: false });
    add(new T.BoxGeometry(3.4, 0.06, 22), toon('#f2b661'), [0, 0.03, 0]);
    for (let i = -3; i <= 3; i++) add(new T.PlaneGeometry(0.025, 22), flat('#b87432'), [i * 0.48, 0.066, 0], FLOOR);
    for (const s of [-1, 1]) { add(new T.CapsuleGeometry(0.11, 22, 4, 12), flat(s < 0 ? '#45dcff' : '#ff3fb4'), [s * 1.8, 0.14, 0], [Math.PI / 2, 0, 0]); }
    for (let i = -1; i <= 1; i++) add(new T.ConeGeometry(0.16, 0.5, 3), flat('#ff5b3f'), [i * 0.8, 0.08, -1.5 - (1 - Math.abs(i)) * 0.6], [-Math.PI / 2, 0, 0]).scale.set(1, 1, 0.05);
    const penguin = (x: number, z: number, tip: P = [0, 0, 0], y = 0.06) => {
      const g = new T.Group(); const put = (geo: T.BufferGeometry, c: string, at: P, s: P = [1, 1, 1], r: P = [0, 0, 0]) => { const m = new T.Mesh(geo, toon(c)); m.position.set(...at); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; g.add(m); };
      const ball1 = new T.SphereGeometry(1, 28, 20);
      put(ball1, '#26294f', [0, 0.42, 0], [0.31, 0.43, 0.29]); put(ball1, '#ffffff', [0, 0.38, 0.07], [0.24, 0.34, 0.25]);
      put(ball1, '#26294f', [0, 0.88, 0], [0.26, 0.25, 0.25]); 
      for (const s of [-1, 1]) { put(ball1, '#ffffff', [s * 0.095, 0.9, 0.17], [0.1, 0.12, 0.1]); put(ball1, '#14162a', [s * 0.085, 0.91, 0.262], [0.04, 0.055, 0.03]); put(ball1, '#ff9a2a', [s * 0.13, 0.03, 0.14], [0.12, 0.05, 0.17]); put(ball1, '#26294f', [s * 0.33, 0.5, 0.02], [0.06, 0.24, 0.13], [0, 0, s * 0.6]); }
      put(new T.ConeGeometry(0.07, 0.17, 16), '#ff9a2a', [0, 0.82, 0.31], [1, 1, 1], [Math.PI / 2, 0, 0]);
      put(new T.TorusGeometry(0.2, 0.06, 10, 28), '#ff3f6e', [0, 0.69, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      g.position.set(x, y, z); g.rotation.set(...tip); scene.add(g);
    };
    const z0 = goalZ + 3.2;
    for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) penguin((i - row / 2) * 0.82, z0 - row * 0.72, [0, (i - row / 2) * -0.12, 0]);
    ball([0.62, 0.6, -0.4], 0.55); for (let i = 1; i < 5; i++) ring([0.62 + i * 0.05, 0.08, -0.2 + i * 0.75], 0.5 - i * 0.05, 0.1, '#ffffff', FLOOR, 0.5 - i * 0.09);
    look([-0.45, 1.25, 3.0], [0.1, 0.5, goalZ + 1.5], 40);
    hud.innerHTML = '<div class=pill><small>ROLL</small>2 / 5<small>PENGUINS</small>17</div><div class=hint>Left and right to bend the ball!</div>';
  },
  trail() {
    const { hoop, goalZ } = along('skyline-court', 24, 11, { height: 2.6, distance: 9, fieldOfView: 50 });
    who('flash', 'run', 0.18, [-0.1, 0, 3.6], Math.PI); ball([0.25, 0.16, 2.8]);
    who('tank', 'ready', 0.3, [-1.3, 0, 0.2], 0.2, { team: 'red', face: 'determined' });
    who('ruby', 'ready', 0.6, [1.25, 0, -3], -0.1, { team: 'red', face: 'shocked' });
    who('blaze', 'ready', 0.1, [-0.9, 0, -6.2], 0.1, { team: 'red', face: 'determined' });
    const path = new T.CatmullRomCurve3([[0, 6], [0.5, 3], [0.9, 1], [0, -1], [-0.6, -3], [0, -5], [0.7, -6.5], [0, -9]].map(([x, z]) => new T.Vector3(x, 0.05, z)));
    for (let i = 4; i < 17; i++) { const p = path.getPoint(i / 17), t = path.getTangent(i / 17); const s = new T.Shape([[-0.24, -0.1], [0, 0.12], [0.24, -0.1], [0.24, 0.04], [0, 0.26], [-0.24, 0.04]].map(([x, y]) => new T.Vector2(x! * 1.7, y! * 1.9))); add(new T.ShapeGeometry(s), flat(i % 2 ? '#45dcff' : '#ffe14d', 0.9), [p.x, 0.06, p.z], [-Math.PI / 2, 0, Math.atan2(-t.x, -t.z)]); }
    for (const z of [3, -1, -5]) for (const s of [-1, 1]) add(new T.ConeGeometry(0.17, 0.42, 20), toon('#ff7a1f'), [s * 2.5, 0.21, z]);
    ring([hoop[0], hoop[1], hoop[2] + 0.1], 0.85, 0.07, '#ffe14d', [0, 0, 0], 0.8); void goalZ;
    look([0.35, 2.7, 9], [0, 0.75, -5], 42);
    hud.innerHTML = '<div class=pill><small>TIME</small>0:14.2<small>BEST</small>0:21.8</div><div class=shout style="left:90px;top:170px">FLICK!</div><div class=hint>Follow the arrows, and finish with a dunk!</div>';
  },
  dunk() {
    const { goalZ, hoop, pitch } = along('street-court', 12, 13, { height: 1.4, distance: 5, fieldOfView: 80 }, { leaveOut: [] as string[] });
    const z = -goalZ; const by = -hoop[2];
    const f = who('flash', 'dunk', 0.42, [0.1, 0.75, by - 1.2], 0.15, { face: 'laughing' }); f.root.updateMatrixWorld(true);
    const h = new T.Vector3(); f.joints.rightElbow?.getWorldPosition(h); ball([h.x, h.y + 0.42, h.z + 0.1], 0.17);
    [['kuma', -2.5, '9'], ['mali', -4.2, '10'], ['moose', 0.75, '8']].forEach(([n, x, score]) => {
      who(n as string, 'celebrate', 0.3, [x as number, 0, 0.6], (x as number) > 0 ? -0.3 : 0.3, { team: 'thailand' });
      const c = document.createElement('canvas'); c.width = c.height = 256; const p = c.getContext('2d')!; p.fillStyle = '#fff'; p.fillRect(0, 0, 256, 256); p.lineWidth = 22; p.strokeStyle = '#ff3fb4'; p.strokeRect(0, 0, 256, 256); p.fillStyle = '#2a1259'; p.font = "italic 900 170px 'Exo 2'"; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(score as string, 122, 138);
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; add(new T.PlaneGeometry(0.85, 0.85), new T.MeshBasicMaterial({ map: tex }), [x as number, 2.35, 0.8]);
    });
    pitch.object.children[0]!.visible = true; look([1.25, 0.5, by + 0.6], [0.15, 2.05, by - 2], 72);
    hud.innerHTML = '<div class=pill style="left:auto;right:50px;translate:none"><small>DUNK</small>2 / 3<small>SCORE</small>27</div><div class=shout style="right:60px;top:170px">NEW TRICK! +5</div>';
  },
  floor() {
    const arena = savedArenas().find((a) => a.id === 'sunset-city')!;
    const m = createArenaModel({ ...arena, scenery: [], elements: [] }); scene.add(m.object); addLights(scene, { ...arena.light, sunFrom: { x: -5, y: 14, z: 4 } }, 14);
    const mine = ['blue', 'red']; void mine;
    const [nx, nz, s] = [15, 9, 1.12];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = i - 7, z = j - 4; if (Math.abs(x) === 7 && Math.abs(z) === 4) continue;
      const wave = x + Math.sin(z * 1.3 + 1) * 2.2; const c = wave < -0.8 ? '#2f8dff' : wave > 2.2 ? '#ff4f7e' : '#ffffff';
      const star = (x === 1 && z === -2); add(new T.PlaneGeometry(s - 0.08, s - 0.08), flat(star ? '#ffe14d' : c, c === '#ffffff' && !star ? 0.16 : 0.88), [x * s, 0.045, z * s], FLOOR);
    }
    who('flash', 'run', 0.2, [-0.6, 0, 1.3], 1.2, { size: 1.25 }); who('comet', 'run', 0.6, [-4.6, 0, -2.4], 2.4, { size: 1.25 });
    who('ruby', 'run', 0.4, [3.2, 0, -1.2], -1.9, { team: 'red', size: 1.25 }); who('skip', 'run', 0.8, [5.4, 0, 2.7], -2.6, { team: 'red', size: 1.25 });
    ball([0.1, 0.2, 1.1], 0.22); ring([-0.6, 0.06, 1.3], 0.75, 0.1, '#ffe14d', FLOOR);
    camera.up.set(0, 0, -1); look([0, 27, 0.01], [0, 0, 0], 25.5);
    hud.innerHTML = '<div class=pill style="gap:18px"><span style="color:#6db8ff">BLUE 52</span><small>0:19</small><span style="color:#ff86a4">RED 41</span></div><div class=hint>Run to paint. Most tiles wins!</div>';
  },
  balance() {
    along('sunset-city', 12, 13, { height: 2.2, distance: 6, fieldOfView: 45 }, { goals: false });
    ([['flash', -1.35, 0.13, 'blue', 'shocked', '#45dcff'], ['ruby', 1.35, -0.05, 'red', 'happy', '#ff3fb4']] as const).forEach(([n, x, tilt, team, face, c]) => {
      const m = who(n, 'ready', 0.3, [x, 0, 2], tilt * 1.5, { team, face }); m.root.rotation.z = -tilt; m.joints.leftShoulder!.rotation.set(0, 0, 1.25); m.joints.rightShoulder!.rotation.set(0, 0, -1.25); m.joints.leftElbow!.rotation.set(0, 0, 0); m.joints.rightElbow!.rotation.set(0, 0, 0); m.root.updateMatrixWorld(true);
      const h = m.joints.head!.getWorldPosition(new T.Vector3()); const top = new T.Box3().setFromObject(m.joints.head!).max.y;
      ball([h.x + tilt * 1.6, Math.min(top, h.y + 0.78) + 0.16, h.z], 0.22);
      add(new T.CylinderGeometry(0.75, 0.85, 0.12, 40), toon(c), [x, 0.03, 2]); m.root.position.y = 0.09;
      for (const d of [-1, 1]) add(new T.TorusGeometry(0.42, 0.025, 8, 24, 0.9), flat('#ffffff'), [h.x + tilt * 1.6, Math.min(top, h.y + 0.78) + 0.2, h.z], [0, 0, d > 0 ? -0.45 : Math.PI - 0.45]);
    });
    look([0, 1.45, 7.4], [0, 1.22, 0], 34);
    hud.innerHTML = two('0:18', '0:18') + '<div class=shout style="left:90px;top:135px;font-size:58px">WHOA!</div><div class=hint>Lean left and right. Do not drop it!</div>';
  },
  copy() {
    along('blossom-hill', 12, 13, { height: 2.2, distance: 6, fieldOfView: 45 }, { goals: false });
    add(new T.CylinderGeometry(1.1, 1.25, 0.5, 48), toon('#7a4fe0'), [0, 0.25, -1.2]); add(new T.TorusGeometry(1.12, 0.05, 8, 48), flat('#ffe14d'), [0, 0.5, -1.2], [Math.PI / 2, 0, 0]);
    who('coach-pip', 'disco', 0.1, [0, 0.5, -1.2], 0, { face: 'laughing' });
    who('flash', 'disco', 0.1, [-1.75, 0, 1], 0.12, { face: 'happy' }); who('ruby', 'chicken', 0.3, [1.75, 0, 1], -0.12, { team: 'red', face: 'shocked' });
    ring([-1.75, 0.05, 1], 0.7, 0.09, '#45dcff', FLOOR); ring([1.75, 0.05, 1], 0.7, 0.09, '#ff3fb4', FLOOR);
    look([0, 1.7, 7.2], [0, 1.15, 0], 36);
    hud.innerHTML = two('7', '6') + '<div class=shout style="left:150px;top:200px;font-size:52px">YES!</div><div class=shout style="right:140px;top:200px;font-size:52px;rotate:5deg;color:#ff9ad0">OOPS!</div><div class=hint>Do what Coach Pip does!</div>';
  },
  freeze() {
    along('carnival-bay', 16, 13, { height: 2.2, distance: 6, fieldOfView: 50 }, { goals: false });
    who('coach-pip', 'spread', 0.35, [-0.1, 0, 4.4], Math.PI, { face: 'determined' });
    who('flash', 'run', 0.18, [-1.9, 0, 0.4], 0.25, { face: 'shocked' }); ball([-1.55, 0.16, 1.05]);
    const r = who('ruby', 'stumble', 0.4, [1.8, 0, -0.5], -0.2, { team: 'red', face: 'shocked' }); void r; ball([2.5, 0.16, 0.7]);
    for (const [x, c] of [[-1.9, '#45dcff'], [1.8, '#ff3fb4']] as const) add(new T.PlaneGeometry(1.7, 15), flat(c, 0.25), [x, 0.04, -2.2], FLOOR);
    add(new T.PlaneGeometry(6, 0.16), flat('#ffe14d'), [0, 0.05, 3.3], FLOOR);
    look([0.55, 2.1, 8.2], [0.05, 0.95, 0], 40);
    hud.innerHTML = two('1', '2') + '<div class=shout style="left:50%;top:120px;translate:-50% 0;font-size:96px">FREEZE!</div><div class=hint>Creep up, and stop when Coach turns round!</div>';
  },
  bump() {
    along('river-lanterns', 13, 13, { height: 3.4, distance: 8, fieldOfView: 45 }, { goals: false });
    add(new T.CylinderGeometry(3.1, 2.7, 0.7, 64), toon('#ffd23f'), [0, 0.35, 0]); add(new T.CylinderGeometry(2.8, 2.8, 0.04, 64), toon('#6a4df0'), [0, 0.71, 0]); ring([0, 0.75, 0], 1.5, 0.12, '#ffffff', FLOOR, 0.6); add(new T.TorusGeometry(3.08, 0.07, 10, 64), flat('#ff3fb4'), [0, 0.68, 0], [Math.PI / 2, 0, 0]);
    ([['flash', -0.72, 'blue', 'determined', 0.16], ['ruby', 0.72, 'red', 'shocked', -0.3]] as const).forEach(([n, x, team, face, lean]) => {
      ball([x, 1.37, 0.2], 0.64); const m = who(n, 'ready', 0.4, [x, 1.98, 0.2], x < 0 ? 1.0 : -1.0, { team, face }); m.root.rotation.z = lean < 0 ? -0.22 : -0.1; m.joints.leftShoulder!.rotation.set(0, 0, 1.2); m.joints.rightShoulder!.rotation.set(0, 0, -1.2);
    });
    const star = new T.Shape(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.2 : 0.42; const a = (i / 16) * Math.PI * 2; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(r, 0); } add(new T.ShapeGeometry(star), flat('#fff3a0'), [0, 1.4, 0.95]);
    look([0, 3.7, 7.6], [0, 1.45, 0], 38);
    hud.innerHTML = two('★★☆', '★☆☆') + '<div class=shout style="right:130px;top:150px;font-size:66px">BOING!</div><div class=hint>Bump them off. Best of five!</div>';
  },
  hurdles() {
    const { arena } = along('skyline-court', 11, 20, { height: 2.6, distance: 8, fieldOfView: 45 }, { goals: false }); void arena;
    ([[-0.9, '#45dcff'], [1.0, '#ff3fb4']] as const).forEach(([z, c]) => {
      add(new T.PlaneGeometry(24, 1.6), flat(c, 0.3), [0, 0.04, z], FLOOR);
      for (const x of [-4.2, 0.55, 5.3]) { for (const s of [-1, 1]) add(new T.CylinderGeometry(0.045, 0.045, 0.55, 12), toon('#ffffff'), [x, 0.28, z + s * 0.6]); add(new T.BoxGeometry(0.09, 0.2, 1.4), toon(c), [x, 0.5, z]); }
    });
    who('ruby', 'dash', 0.35, [-1.3, 0, 1.0], Math.PI / 2, { team: 'red', face: 'determined' });
    who('flash', 'dodgeLeap', 0.4, [0.45, 0.62, -0.9], Math.PI / 2, { face: 'laughing' });
    look([4.2, 2.1, 7.6], [0.1, 0.95, 0], 36);
    hud.innerHTML = two('1st', '2nd') + '<div class=hint>Tap to run, and jump the hurdles!</div>';
  },
  carry() {
    along('street-court', 18, 13, { height: 2.4, distance: 6, fieldOfView: 50 }, { goals: false });
    const tilt = 0.07; const y = 0.56;
    for (const m of [who('flash', 'run', 0.2, [-1.25, 0, 2], 0.45, { face: 'determined' }), who('ruby', 'run', 0.7, [1.25, 0, 2], -0.45, { team: 'red', face: 'shocked' })]) { for (const j of ['leftShoulder', 'rightShoulder'] as const) m.joints[j]!.rotation.set(-0.75, 0, 0); for (const j of ['leftElbow', 'rightElbow'] as const) m.joints[j]!.rotation.set(-0.35, 0, 0); }
    const g = new T.Group(); const plank = new T.Mesh(new T.BoxGeometry(2.1, 0.09, 0.5), toon('#f2b661')); plank.castShadow = true; g.add(plank);
    for (const s of [-1, 1]) { const e = new T.Mesh(new T.BoxGeometry(0.14, 0.13, 0.54), toon(s < 0 ? '#45dcff' : '#ff3fb4')); e.position.x = s * 1.02; g.add(e); }
    g.position.set(0, y, 2.42); g.rotation.z = -tilt; scene.add(g);
    ([[-0.42, 0.26], [0.02, 0.24], [0.46, 0.2], [-0.2, 0.62], [0.26, 0.58], [0.12, 0.98]] as const).forEach(([x, up]) => ball([x, y + up - x * tilt * 0.4, 2.42], 0.215));
    for (const [x, z] of [[-3, -0.5], [2.8, -1.6], [-1.8, -3]] as const) add(new T.ConeGeometry(0.2, 0.5, 20), toon('#ff7a1f'), [x, 0.25, z]);
    ball([1.35, 0.2, 3.35], 0.2);
    look([0.2, 1.6, 7.3], [0, 1.08, 0], 36);
    hud.innerHTML = '<div class=pill><small>TOGETHER</small>6 BALLS<small>TIME</small>0:21</div><div class=shout style="left:90px;top:150px;font-size:58px">WOBBLE!</div><div class=hint>Walk together, and keep it level!</div>';
  },
  /** The other way round: nothing of the game is turned, only the scenery, and the camera looks along +X. `?scene=turned&arena=<id>` */
  turned() {
    const arena = savedArenas().find((a) => a.id === (q.get('arena') ?? 'sunset-city'))!;
    const straight = { ...arena, hoop: { ...arena.hoop, turn: 0 } };
    const pitch = createArenaModel({ ...straight, scenery: [], elements: [] });
    const back = createArenaModel({ ...arena, elements: [], camera: { height: 2.6, distance: 6, fieldOfView: 50 }, pitch: { ...arena.pitch, length: arena.pitch.width + 8, width: arena.pitch.length + arena.goal.depth * 2 + 0.6 }, scenery: arena.scenery });
    back.object.remove(back.object.children[0]!, back.object.children[1]!);
    back.object.rotation.y = -Math.PI / 2;
    scene.add(pitch.object, back.object); addLights(scene, arena.light, 14); pitch.update(0.1); back.update(0.1);
    const x = arena.pitch.length / 2;
    who('hoot', 'ready', 0.3, [x - 0.3, 0, 0], -Math.PI / 2, { team: 'red', role: 'keeper' }); who('flash', 'kick', 0.2, [x - 7, 0, -0.75], Math.PI / 2); ball([x - 6, 0.16, 0]);
    look([x - 11, 2.05, 0.75], [x, 0.95, 0.15], 42); hud.innerHTML = '';
  },
};
await document.fonts.load("italic 900 40px 'Exo 2'");
scenes[id]!();
if (q.has('bare')) hud.innerHTML = '';
void createAnimator;
await vp.prepare();
document.body.dataset.ready = 'yes';
