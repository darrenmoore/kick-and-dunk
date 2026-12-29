import { el } from '../../../tools/shared/dom.ts';
import type { Character } from '../../content/character.ts';
import { savedCharacters } from '../../content/character_files.ts';
import { cfg } from '../../content/config.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { type CastMember, createShowcase } from '../../presentation/showcase.ts';
import { whoSheIs } from '../arcade/choice.ts';
import { nightStreet } from '../night_street.ts';

/** Who poses where on the title screen, by id. Blue is on the left and red on the right, the nearest first. The very first place is hers. */
const PLACES: readonly (Omit<CastMember, 'character'> & { id: string })[] = [
  { id: 'flash', clip: 'footOnBall', trick: 'juggle', at: { x: -1.38, z: 5.7 }, turn: 0.3 },
  { id: 'ruby', clip: 'crouch', trick: 'ready', at: { x: 1.42, z: 5.85 }, turn: -0.42 },
  { id: 'comet', clip: 'stretch', trick: 'ready', at: { x: -3.4, z: 3.3 }, turn: 0.45, face: 'determined' },
  { id: 'blaze', clip: 'bounce', at: { x: 3.5, z: 3.3 }, turn: -0.35, face: 'determined' },
  { id: 'sky', clip: 'armsFolded', trick: 'cheer', at: { x: -2.3, z: -0.2 }, turn: 0.2 },
  { id: 'tank', clip: 'armsFolded', at: { x: 2.55, z: 2.6 }, turn: -0.3, face: 'determined' },
];

/** The title's players. Somebody who has been deleted simply is not there. Whoever she chose to be stands in front, and they change places. */
function titleCast(players: readonly Character[]): CastMember[] {
  const front = PLACES[0]?.id;
  const mine = whoSheIs()?.id ?? front;
  return PLACES.flatMap(({ id, ...place }) => {
    const who = id === front ? mine : id === mine ? front : id;
    const character = players.find((player) => player.id === who);
    return character ? [{ character, ...place }] : [];
  });
}

/** The players behind the title, in a `.scene` that shows itself once everybody is there. */
export function createTitleScene(stage: HTMLElement, quality: Quality) {
  const container = el('div', { className: 'scene' });
  stage.append(container);
  const showcase = createShowcase(container, {
    arena: nightStreet(), quality, cast: titleCast(savedCharacters()), camera: cfg('showcase.title.camera'),
  });
  void showcase.ready.then(() => container.classList.add('shown'));
  return {
    /** She pressed Play. */
    cheer() {
      showcase.play('cheer');
      showcase.setFace('laughing');
      for (const side of ['left', 'right'] as const) showcase.onScore(side);
    },
    dispose() {
      showcase.dispose();
      container.remove();
    },
  };
}
export type TitleScene = ReturnType<typeof createTitleScene>;
