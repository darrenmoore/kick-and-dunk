import { BoxGeometry, type BufferGeometry, Group, type Material, Mesh, MeshToonMaterial } from 'three';
import { savedCharacters } from '../../content/character_files.ts';
import { cfg } from '../../content/config.ts';
import { type Clip, clips } from '../animation/clips.ts';
import { definePiece } from '../arena/piece.ts';
import { createCharacterModel } from '../characters/model.ts';
import { fromFence } from './shared/backdrop.ts';
import { joined, painted, repeatable, toon } from './shared/build.ts';

/** How far they are through the clip in which they stand still: arms up, and then only the hopping moves them. */
const ARMS_UP = 0.5;
const CHEER_SECONDS = 4;
const HOPS_PER_SECOND = 2.1;
/** Metres. */
const HOP = 0.3;
const LEAN = 0.09;

/**
 * Somebody from content/characters/ as one shape in one pose. A player who can move is about thirty draws, and this is two, so that a row
 * of them costs next to nothing.
 */
function statue(id: string, withOutline: boolean): Group {
  const object = new Group();
  const character = savedCharacters().find((each) => each.id === id);
  if (!character) return object;
  const model = createCharacterModel(character);
  const { cheer }: { cheer: Clip } = clips;
  model.setPose(cheer.pose(ARMS_UP, true));
  model.setFace('laughing');
  model.root.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  const used = new Set<BufferGeometry>();
  let skin: Material | undefined;
  let outline: Material | undefined;
  model.root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { geometry, material } = part as Mesh<BufferGeometry, Material>;
    if (!(material instanceof MeshToonMaterial)) {
      outline = material;
      return;
    }
    skin = material;
    parts.push(geometry.clone().applyMatrix4(part.matrixWorld));
    used.add(geometry);
  });
  for (const geometry of used) geometry.dispose();
  if (!skin || !parts.length) return object;
  // Not `model.dispose()`: the picture and the material live on in here, and go with the arena.
  const whole = joined(parts);
  // They are in the air in that pose.
  whole.computeBoundingBox();
  whole.translate(0, -(whole.boundingBox?.min.y ?? 0), 0);
  object.add(new Mesh(whole, skin));
  if (withOutline && outline) object.add(new Mesh(whole, outline));
  return object;
}

export default definePiece({
  label: 'Somebody watching',
  settings: {
    who: {
      kind: 'choice', label: 'Who', default: cfg('teams.blue.star'),
      options: Object.fromEntries(savedCharacters().map(({ id, name }) => [id, name])),
    },
    box: { kind: 'color', label: 'What they stand on', default: '#3b2359' },
    bestOnly: { kind: 'switch', label: 'Only in the best picture', default: false },
  },
  startsAt: { y: 1.1, z: -0.6 },
  build({ arena, places, settings, quality }) {
    const object = new Group();
    if (settings.bestOnly && quality === 'low') return { object };
    const random = repeatable([...settings.who].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 1e6);
    const people = fromFence(arena, places).map(({ x, y, z, turn, size }) => {
      const person = statue(settings.who, quality === 'high');
      const stand = new Group();
      stand.position.set(x, y, z);
      stand.rotation.y = (turn * Math.PI) / 180;
      stand.scale.setScalar(size);
      stand.add(person);
      if (y > 0) stand.add(new Mesh(painted(new BoxGeometry(1, y / size, 0.7).translate(0, -y / size / 2, 0), settings.box), toon()));
      object.add(stand);
      return { person, beat: random(0, 1), speed: random(0.9, 1.1) };
    });
    let time = 0;
    let cheer = 0;
    let excited = 0;
    return {
      object,
      update(seconds) {
        time += seconds;
        cheer = Math.max(0, cheer - seconds / CHEER_SECONDS);
        for (const { person, beat, speed } of people) {
          const at = (time * HOPS_PER_SECOND * speed + beat) * Math.PI;
          // Now and then by themselves, more the more exciting it is, and all of them after a goal.
          const calm = Math.max(0, Math.sin(time * 0.7 + beat * 40) - 0.45);
          person.position.y = Math.abs(Math.sin(at)) * HOP * Math.min(1, Math.max(cheer * 1.6, excited * 0.75, calm));
          person.rotation.z = Math.sin(at) * LEAN;
        }
      },
      onScore: () => void (cheer = 1),
      onExcited: (how) => void (excited = how),
    };
  },
});
