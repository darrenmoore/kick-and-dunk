import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import { el } from '../../tools/shared/dom.ts';
import type { Arena } from '../content/arena.ts';
import { cfg } from '../content/config.ts';
import { cameraView, cameraViewIds } from '../content/lookup.ts';
import { createDirector } from '../presentation/camera/director.ts';
import type { MatchEvent, MatchState, Side, Vec3 } from '../simulation/types.ts';
import { createAnyPress } from './input/any_press.ts';
import type { Input } from './input/input.ts';
import { settings } from './settings.ts';
import './camera_crew.css';

/** Says for a moment which view she has now, in the corner where nobody plays. */
function createViewLabel() {
  const name = el('span');
  const element = el('p', { className: 'view-label', role: 'status' });
  element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h12v10H3ZM15 11l6-4v10l-6-4" /></svg>';
  element.append(name);
  return {
    element,
    say(text: string) {
      name.textContent = text;
      for (const animation of element.getAnimations()) animation.cancel();
      element.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
        { duration: cfg('camera.labelSeconds') * 1000 },
      );
    },
  };
}

/**
 * The camera of a match, with the view she likes, the button that changes it, the right stick and the big moments. It only ever
 * reads the match.
 * For checks, the address can say `view=close`, which is not remembered.
 */
export function createCameraCrew({ arena, says, camera, picture, people, towards, input, address }: {
  arena: Arena;
  /** What there is to know about the others, under the name of the arena in the opening. */
  says?: string;
  camera: PerspectiveCamera;
  /** Says in `data-moment` which big moment is going on, so that a stylesheet can make room for it. */
  picture: HTMLElement;
  /** Whoever a person is playing. */
  people(): readonly string[];
  /** The end where this player scores, if it is only one. */
  towards(player: string): Side | undefined;
  input: Input;
  address: URLSearchParams;
}) {
  let asked = cameraViewIds().find((id) => id === address.get('view'));
  const view = () => asked ?? settings.get().view;
  const director = createDirector({ arena, people, towards, settings: () => ({ view: view(), calm: settings.get().calm }) });
  const label = createViewLabel();
  const where = el('p', { className: 'arena-name', textContent: arena.name });
  if (says) where.append(el('span', { textContent: says }));
  /** Skips the opening. */
  const press = createAnyPress(input);
  const heard = new Vector3();

  return {
    /** Goes on top of the picture. */
    onTop: [label.element, where],
    home: director.home,
    get near() { return director.near; },
    /** The one she has now: an id from `views` in camera.json. */
    get view() { return view(); },
    /** A big moment is going on, such as a close-up. */
    get showing() { return director.showing; },
    /** The match has to wait: the opening is going on. */
    get holds() { return director.holds; },
    onEvent: director.onEvent,
    /** How far to the left or right a sound is that comes from there, as it was in the last picture. */
    panOf({ x, y, z }: Vec3): number {
      return MathUtils.clamp(heard.set(x, y, z).project(camera).x, -1, 1) * cfg('camera.soundSpread');
    },
    /** A look round the arena before the first kick-off. Any key, button or tap skips it. */
    open(): void {
      if (director.play('kick-off')) press.start();
    },
    /** On to the next view in the list. */
    change(): void {
      // Nothing moves then, whatever she chose. Her choice is kept for when she turns it off again.
      if (settings.get().calm) return label.say('Calmer picture is on');
      const ids = cameraViewIds();
      const next = ids[(ids.indexOf(view()) + 1) % ids.length] ?? view();
      asked = undefined;
      settings.set({ view: next });
      label.say(cameraView(next).label);
    },
    /** Puts the camera in its place, once a picture. `seconds` is real time, and 0 while paused. */
    update(before: MatchState, now: MatchState, share: number, seconds: number): void {
      director.lookAround(input.look());
      if (!director.holds) press.stop();
      else if (press.came(seconds)) {
        director.stop();
        // Or the same press would shoot.
        input.startFresh();
      }
      director.update(camera, before, now, share, seconds);
      const showing = director.showing ?? '';
      if (picture.dataset.moment !== showing) picture.dataset.moment = showing;
    },
    dispose: press.stop,
  };
}
