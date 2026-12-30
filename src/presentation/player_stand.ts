import type { Character } from '../content/character.ts';
import { kitOf } from './characters/look.ts';
import { createAnimator } from './animation/animator.ts';
import { type ClipId, clips } from './animation/clips.ts';
import { type CharacterModel, createCharacterModel } from './characters/model.ts';
import type { FaceId } from './characters/faces.ts';
import { createStand, type Stand } from './stand.ts';

/** One player on the stand, who can be changed for another at any moment and goes on with what they were doing. */
export interface PlayerStand extends Pick<Stand, 'setView' | 'zoom' | 'turnTo' | 'dispose'> {
  show(character: Character): void;
  /** Starts a clip. One that ends goes back to standing about. */
  play(id: ClipId): void;
  setFace(id: FaceId): void;
}

export function createPlayerStand(container: HTMLElement, onClip: (id: ClipId) => void = () => {}): PlayerStand {
  let model: CharacterModel | undefined;
  let bodyHeight = 0;
  let lift = 0;
  let waiting: Character | undefined;
  let face: FaceId | undefined;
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
        if (face) model.setFace(face);
        stand.turntable.add(model.root);
        bodyHeight = waiting.body.height;
        stand.setEdge(kitOf(waiting).shirt);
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
    turnTo: stand.turnTo,
    setFace(id) {
      face = id;
      model?.setFace(id);
    },
    dispose() {
      model?.dispose();
      stand.dispose();
    },
  };
}
