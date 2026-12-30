import type { Character } from '../../content/character.ts';
import { createAnimator } from '../animation/animator.ts';
import { type ClipId, clips } from '../animation/clips.ts';
import { createCharacterModel } from '../characters/model.ts';

/** Some clips go on for ever. */
const CLAPS_FOR = 1.6;

/** The coach at the side of the pitch. Only to be seen: nobody in the match knows about them, and no ball hits them. */
export function createCoachView(character: Character) {
  const model = createCharacterModel(character);
  const animator = createAnimator(model.setPose);
  animator.play('idle');
  const { root } = model;
  let left = 0;

  return {
    object: root,
    /** For a moment. */
    play(clip: ClipId): void {
      animator.play(clip);
      model.setFace('happy');
      left = CLAPS_FOR;
    },
    update(seconds: number): void {
      left -= seconds;
      if (left < 0 && (clips[animator.current].loop || animator.finished)) animator.play('idle');
      animator.update(seconds);
    },
    dispose: (): void => model.dispose(),
  };
}
