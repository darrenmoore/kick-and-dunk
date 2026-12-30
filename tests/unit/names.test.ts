import { PerspectiveCamera, Sprite, Vector3 } from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { createNames } from '../../src/presentation/match/names.ts';
import { withoutScreen } from './no_screen.ts';

withoutScreen();
// Without a pen, every name takes the whole width of its paper.
beforeAll(() => void vi.stubGlobal('HTMLCanvasElement', class {}));

/** From above and in front, as in a match. `near` is how far the camera is, as a share of the usual. */
function pitch(places: Record<string, readonly [x: number, z: number]>, near = 1) {
  const camera = new PerspectiveCamera(40, 16 / 9);
  camera.position.set(0, 14, 20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const home = camera.clone();
  camera.position.multiplyScalar(near);
  camera.updateMatrixWorld();
  const cast = Object.keys(places).map((id) => ({ ...newCharacter(), id, name: id, team: id.startsWith('red') ? 'red' : 'blue' }));
  const names = createNames(cast, { friends: 'blue' });
  const headOf = (id: string) => {
    const [x, z] = places[id] ?? [0, 0];
    return new Vector3(x, 1.3, z);
  };
  const usual = { headOf, playing: ['ann'], own: ['ann'], marked: [] as string[], holder: undefined as string | undefined, balls: [] as Vector3[], mayShow: true };
  return {
    headOf,
    /** How solid each name is, once it has had time to come or go. */
    after(change: Partial<typeof usual> = {}, seconds = 1) {
      names.draw({ ...usual, ...change }, { camera, home }, seconds);
      return Object.fromEntries(cast.map(({ id }, i) => {
        const sprite = names.object.children[i];
        if (!(sprite instanceof Sprite)) throw new Error('No name');
        return [id, sprite.visible ? sprite.material.opacity : 0];
      }));
    },
  };
}
const { brightness } = cfg('game.cues.otherNames');
const { faintest } = cfg('game.cues.nameTag');

it('gives a small name to everybody except whoever a person plays, also after changing player', () => {
  const { after } = pitch({ ann: [-6, 0], mate: [0, 0], red1: [6, 0] });
  expect(after()).toEqual({ ann: 0, mate: brightness, red1: brightness });
  // Her own name went along to the mate, so it must not be over her old body as well.
  expect(after({ playing: ['mate'] })).toEqual({ ann: 0, mate: 0, red1: brightness });
});

it('has no small name on her, on her own name or on a face', () => {
  // Red1 is just behind her, so that name would be among hers.
  // Red3 stands just in front of red2, with a name that would be over red2's face.
  const { after } = pitch({ ann: [0, 0], red1: [0, -1], red2: [6, 0], red3: [6, 0.7] });
  const seen = after();
  expect(seen.red1).toBe(0);
  expect(seen.red2).toBe(brightness);
  expect(seen.red3).toBe(0);
});

it('leaves the room to whoever has the ball when two names are in the same place', () => {
  const { after } = pitch({ ann: [-6, 0], red1: [4, 0], red2: [4.7, 0] });
  expect(after()).toMatchObject({ red1: brightness, red2: 0 });
  expect(after({ holder: 'red2' })).toMatchObject({ red1: 0, red2: brightness });
});

it('fades for a ball and comes back, and not in one picture', () => {
  const { after, headOf } = pitch({ ann: [-6, 0], red1: [4, 0] });
  after();
  const balls = [headOf('red1').setY(1.6)];
  expect(after({ balls }, 1 / 60).red1).toBeGreaterThan(faintest);
  expect(after({ balls }).red1).toBeCloseTo(faintest);
  expect(after().red1).toBeCloseTo(brightness);
});

it('goes away for a close-up', () => {
  const { after } = pitch({ ann: [-6, 0], red1: [4, 0] });
  after();
  expect(after({ mayShow: false }).red1).toBe(0);
});

it('gives way to what a teammate has over their head, and that teammate has no name', () => {
  // The other is just behind, where the call "Here!" is.
  const { after } = pitch({ ann: [-6, 0], mate: [4, 0], red1: [4.3, -0.9] });
  expect(after({ holder: 'red1' }).red1).toBe(brightness);
  expect(after({ holder: 'red1', marked: ['mate'] })).toMatchObject({ mate: 0, red1: 0 });
});

it('fades for as much of a ball as there is to see from near', () => {
  // In metres the name is half as wide from here, and ends 0.36 from red1. The ball has not got smaller.
  const { after } = pitch({ ann: [-6, 0], red1: [4, 0] }, 0.5);
  expect(after({ balls: [new Vector3(4.6, 1.5, 0)] }).red1).toBe(brightness);
  expect(after({ balls: [new Vector3(4.5, 1.5, 0)] }).red1).toBeCloseTo(faintest);
});

it('waits for lasting room before it comes back, and does not blink in a crowd', () => {
  const { after } = pitch({ ann: [-6, 0], red1: [4, 0], red2: [4.7, 0] });
  after();
  const { waitSeconds } = cfg('game.cues.otherNames');
  // Red2 has the ball for a moment, so red1 makes way.
  expect(after({ holder: 'red2' }).red1).toBe(0);
  const apart = { headOf: (id: string) => new Vector3({ ann: -6, red1: 2 }[id] ?? 7, 1.3, 0) };
  expect(after(apart, waitSeconds * 0.6).red1).toBe(0);
  after({ holder: 'red2' }, waitSeconds * 0.6);
  expect(after(apart, waitSeconds * 0.6).red1).toBe(0);
  expect(after(apart, waitSeconds * 0.6).red1).toBe(brightness);
});

it('leaves the room to the name that is there already, whichever comes first in the team', () => {
  const { after } = pitch({ ann: [-6, 0], red1: [4, 0], red2: [4.7, 0] });
  after({ holder: 'red2' });
  expect(after()).toMatchObject({ red1: 0, red2: brightness });
});
