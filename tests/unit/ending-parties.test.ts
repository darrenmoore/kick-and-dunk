import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { newCharacter } from '../../src/content/character.ts';
import { savedSounds } from '../../src/content/sound_files.ts';
import { createRandom } from '../../src/core/random.ts';
import { dances } from '../../src/game/ending/dances.ts';
import { FANFARES } from '../../src/game/ending/plan.ts';
import { parties, type Party, type Stage, type Who } from '../../src/game/ending/party.ts';
import { cameraAt } from '../../src/game/ending/scene.ts';
import { createTimeline } from '../../src/game/ending/timeline.ts';
import { type ClipId, clips } from '../../src/presentation/animation/clips.ts';
import type { Pose } from '../../src/presentation/animation/pose.ts';
import { createSkeleton } from '../../src/presentation/characters/skeleton.ts';
import { fanPlaces } from '../../src/presentation/effects/shared/fan_places.ts';
import { effects } from '../../src/presentation/library/registry.ts';

// Thousands of poses, and the computer may have more to do than this.
vi.setConfig({ testTimeout: 30_000 });

const all = Object.entries(parties);
const sounds = savedSounds().map(({ id }) => id);
const STEP = 1 / 30;

/** Goes through a party without a picture, and writes down what it would have set off. */
function goThrough(party: Party, { effects: much = 1, calm = false, seconds = 40 } = {}) {
  const timeline = createTimeline();
  const playing: { id: string; until: number }[] = [];
  const most: Record<string, number> = {};
  const heard = new Set<string>();
  const danced: { who: string; clip: ClipId; at: number }[] = [];
  let age = 0;
  const everybody = ['ann', 'mo', 'nia', 'lee', 'kim', 'xan', 'yan'];
  const stage: Stage = {
    mine: 'ann', mates: ['mo', 'nia', 'lee', 'kim'], others: ['xan', 'yan'], color: '#2f8bff', badge: 'wolf', number: 7, effects: much, calm,
    random: createRandom(3),
    in: (after, run) => timeline.in(after, run),
    every(gap, run) {
      const again = (time: number) => {
        run(time);
        timeline.in(gap, () => again(time + 1));
      };
      again(0);
    },
    effect(id) {
      playing.push({ id, until: age + (effects[id]?.seconds() ?? 0) });
      most[id] = Math.max(most[id] ?? 0, playing.filter((each) => each.id === id && each.until > age).length);
    },
    play(clip, who) {
      for (const each of who === undefined ? everybody : [who]) danced.push({ who: each, clip, at: age });
    },
    face() {},
    dance: () => stage.play('robot', 'ann'),
    cheer() {},
    brighten() {},
    sound: (id) => void heard.add(id),
  };
  party.begin(stage);
  for (; age < seconds; age += STEP) timeline.advance(STEP);
  return { most, heard: [...heard], danced };
}

describe.each(all)('the party %s', (_, party) => {
  it('uses effects and sounds that exist', () => {
    const { most, heard } = goThrough(party);
    expect([...Object.keys(most), ...Object.keys(party.needs)].filter((id) => !effects[id])).toEqual([]);
    expect(heard.filter((id) => !sounds.includes(id))).toEqual([]);
  });

  // One more would be made while she is watching, and the picture would stand still for it.
  it.each([{}, { calm: true }, { effects: 0.5 }])('has as many of each effect ready as it ever needs %o', (settings) => {
    const { most } = goThrough(party, settings);
    expect(Object.entries(most).filter(([id, many]) => many > (party.needs[id] ?? 0))).toEqual([]);
  });

  it('has a place for a whole team, and nobody in anybody else', () => {
    const { mine, mates, others } = party.places;
    expect(mates.length).toBeGreaterThan(0);
    const spots = [mine, ...mates, ...others].map(({ at }) => at);
    const near = spots.flatMap((one, i) => spots.slice(i + 1).map((two) => Math.hypot(one.x - two.x, one.z - two.z)));
    expect(Math.min(...near)).toBeGreaterThan(0.6);
  });
});

describe('in a wide picture', () => {
  /** Where everything is, in shares of the picture. Measured in the browser. Her shoes reach a little lower than her ankles, so the buttons begin early. */
  const COVERED = [
    { name: 'the score', left: 0.34, right: 0.66, top: 0, bottom: 0.225 },
    { name: 'the yellow button', left: 0.345, right: 0.72, top: 0.81, bottom: 0.99 },
    // Lower, because it is smaller.
    { name: 'the button beside it', left: 0.72, right: 0.83, top: 0.84, bottom: 0.99 },
    { name: 'the big words in the corner', left: 0.01, right: 0.32, top: 0.76, bottom: 0.99 },
    { name: 'the left edge', left: -9, right: 0.02, top: -9, bottom: 9 },
    { name: 'the right edge', left: 0.98, right: 9, top: -9, bottom: 9 },
    { name: 'the top edge', left: -9, right: 9, top: -9, bottom: 0.04 },
    { name: 'the bottom edge', left: -9, right: 9, top: 0.98, bottom: 9 },
  ];
  /** Big at first, and at the top. The card slants, so it reaches further down on the left. */
  function isBehindWords({ x, y }: { x: number; y: number }, age: number): boolean {
    return age < 3.2 && x > 0.31 && x < 0.69 && y < 0.305 - (x - 0.31) * 0.13;
  }
  const { height } = newCharacter().body;

  function cameraFor(party: Party, age: number, calm: boolean) {
    const view = cameraAt(party.view(), age, calm);
    const along = party.follows?.(age, calm) ?? { x: 0, y: 0, z: 0 };
    const camera = new PerspectiveCamera(view.fieldOfView, 16 / 9, 0.1, 100);
    camera.position.set(view.position.x + along.x, view.position.y + along.y, view.position.z + along.z);
    camera.lookAt(view.target.x + along.x, view.target.y + along.y, view.target.z + along.z);
    camera.updateMatrixWorld(true);
    return camera;
  }
  const inPicture = (at: Vector3, camera: PerspectiveCamera) => {
    const { x, y } = at.project(camera);
    return { x: (x + 1) / 2, y: (1 - y) / 2 };
  };

  const { root, joints, setPose } = createSkeleton(newCharacter().body);
  /** Somebody in the picture, holding a pose. It is the same body each time, so take what you need before the next one. */
  function stand(party: Party, who: Who, age: number, calm: boolean, pose: Pose) {
    const { at, turn } = who.side === 'mine' ? party.places.mine : party.places[who.side][who.i] ?? party.places.mine;
    const spot = { x: at.x, y: 0, z: at.z, turn, ...party.moves?.(who, age, calm) };
    root.position.set(spot.x, spot.y, spot.z);
    root.rotation.y = spot.turn;
    setPose(pose);
    root.updateMatrixWorld(true);
    return joints;
  }

  /** Every way she can be holding herself at that moment: a loop may have begun anywhere, and a trick ends in the loop before it. */
  function posesAt(danced: ReturnType<typeof goThrough>['danced'], party: Party, age: number): { clip: ClipId; pose: Pose }[] {
    const hers = danced.filter(({ who, at }) => who === 'ann' && at <= age);
    const last = hers.at(-1);
    if (last && !clips[last.clip].loop) {
      const share = (age - last.at) / cfg(`animation.seconds.${last.clip}`);
      if (share < 1) return [{ clip: last.clip, pose: clips[last.clip].pose(share) }];
    }
    const loop = hers.filter(({ clip }) => clips[clip].loop).at(-1)?.clip ?? party.places.mine.clip;
    const possible = loop === 'robot' && !party.still ? Object.values(dances).map(({ clip }) => clip) : [loop];
    return possible.flatMap((clip) => [0, 1, 2, 3, 4].map((i) => ({ clip, pose: clips[clip].pose(i / 5) })));
  }

  const cases = all.flatMap(([id, party]) => [false, true].map((calm) => [id, calm, party] as const));
  const MINE: Who = { side: 'mine', i: 0 };

  it.each(cases)('her face in %s (calm: %s) is never behind the words, the score or the buttons', (_, calm, party) => {
    const { danced } = goThrough(party, { calm, seconds: 14 });
    const covered: string[] = [];
    // By the time the score comes the camera has nearly arrived.
    for (let age = 1; age < 14; age += age < 5 ? 0.1 : 1) {
      const camera = cameraFor(party, age, calm);
      for (const { clip, pose } of posesAt(danced, party, age)) {
        const { head } = stand(party, MINE, age, calm, pose);
        const [middle, out] = [0.15, 0.3].map((z) => head.localToWorld(new Vector3(0, 0.15 * height, z * height)));
        // Half way round a somersault there is no face to see.
        if (!middle || !out || out.sub(middle).dot(camera.position.clone().sub(middle)) < 0) continue;
        for (const [part, y] of [['brow', 0.21], ['mouth', 0.09]] as const) {
          const at = inPicture(head.localToWorld(new Vector3(0, y * height, 0.15 * height)), camera);
          const over = COVERED.filter(({ left, right, top, bottom }) => at.x > left && at.x < right && at.y > top && at.y < bottom).map(({ name }) => name);
          if (isBehindWords(at, age)) over.push('the words');
          covered.push(...over.map((name) => `${part}, ${clip} at ${age.toFixed(1)}: ${name} (${at.x.toFixed(2)}, ${at.y.toFixed(2)})`));
        }
      }
    }
    expect(covered).toEqual([]);
  });

  it.each(all)('she is seen down to her shoes in %s', (_, party) => {
    const camera = cameraFor(party, 6, false);
    const { leftAnkle, rightAnkle } = stand(party, MINE, 6, false, clips[party.places.mine.clip].pose(0));
    for (const ankle of [leftAnkle, rightAnkle]) {
      const at = inPicture(ankle.localToWorld(new Vector3(0, 0, 0)), camera);
      expect(COVERED.filter(({ left, right, top, bottom }) => at.x > left && at.x < right && at.y > top && at.y < bottom).map(({ name }) => `${name} (${at.x.toFixed(2)}, ${at.y.toFixed(2)})`)).toEqual([]);
    }
  });

  it.each(all)('nobody is right behind somebody else in %s', (_, party) => {
    const age = 6;
    const camera = cameraFor(party, age, true);
    const everybody: Who[] = [MINE, ...party.places.mates.map((_, i) => ({ side: 'mates', i }) as const), ...party.places.others.map((_, i) => ({ side: 'others', i }) as const)];
    const heads = everybody.map((who) => {
      const { clip } = who.side === 'mine' ? party.places.mine : party.places[who.side][who.i] ?? party.places.mine;
      const at = stand(party, who, age, true, clips[clip].pose(0)).head.localToWorld(new Vector3(0, 0.17 * height, 0));
      return { who: `${who.side} ${who.i}`, far: at.distanceTo(camera.position), ...inPicture(at, camera) };
    });
    const hidden = heads.flatMap((one) => heads
      .filter((two) => two.far < one.far && Math.hypot((one.x - two.x) * (16 / 9), one.y - two.y) < 0.12 / (two.far * 0.65))
      .map((two) => `${one.who} behind ${two.who}`));
    expect(hidden).toEqual([]);
  });
});

it.each([['high', 'many'], ['low', 'manyOnLow']] as const)('fans who run on are all there and never in each other (%s)', (_, many) => {
  const settings = cfg('ending.effects.fans');
  for (const seed of [1, 2, 3]) {
    const places = fanPlaces(settings[many], settings, createRandom(seed));
    const near = places.flatMap((one, i) => places.slice(i + 1).map((two) => Math.hypot(one.x - two.x, one.z - two.z) / ((one.size + two.size) / 2)));
    // Their heads are 0.45 wide.
    expect(Math.min(...near)).toBeGreaterThan(0.7);
    expect(places.length).toBe(settings[many]);
    expect(places.every(({ x, z }) => z <= settings.front && (z < 0.2 || Math.abs(x) >= settings.open))).toBe(true);
  }
});

it('has every fanfare', () => {
  expect([...FANFARES, 'lose', 'draw'].filter((id) => !sounds.includes(id))).toEqual([]);
});
