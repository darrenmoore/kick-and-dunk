import type { Character } from '../../src/content/character.ts';
import { team } from '../../src/content/lookup.ts';
import { createAnimator } from '../../src/presentation/animation/animator.ts';
import { type ClipId, clips } from '../../src/presentation/animation/clips.ts';
import { type CharacterModel, createCharacterModel } from '../../src/presentation/characters/model.ts';
import { createStand, type Stand } from '../shared/stand.ts';

export interface Stage extends Pick<Stand, 'setView' | 'zoom'> {
  show(character: Character): void;
  play(id: ClipId): void;
}

export function createStage(container: HTMLElement, onClip: (id: ClipId) => void): Stage {
  let model: CharacterModel | undefined;
  let bodyHeight = 0;
  let lift = 0;
  let waiting: Character | undefined;
  // Asks for the model each time, so a rebuilt one picks up the animation exactly where it was.
  const animator = createAnimator((pose) => {
    model?.setPose(pose);
    lift = Math.max(0, pose.move[1]) * bodyHeight;
  });
  let announced: ClipId | undefined;

  const stand = createStand(container, {
    label: 'Your player',
    onFrame(seconds) {
      // At most one rebuild per frame, however fast a slider is dragged.
      if (waiting) {
        model?.dispose();
        model = createCharacterModel(waiting);
        stand.turntable.add(model.root);
        bodyHeight = waiting.body.height;
        stand.setEdge(team(waiting.team)[waiting.role].shirt);
        waiting = undefined;
      }
      if (animator.finished && !clips[animator.current].loop) animator.play('idle');
      animator.update(seconds);
      if (animator.current !== announced) {
        announced = animator.current;
        onClip(announced);
      }
      return lift;
    },
  });

  return {
    show: (character) => (waiting = character),
    play: (id) => animator.play(id),
    setView: stand.setView,
    zoom: stand.zoom,
  };
}
