import { defineGraphic } from '../library/graphic.ts';
import { createLettering, isCalm } from '../library/lettering.ts';
import './ready.css';

export interface Ready {
  /** It asks for a press, asks once more because nobody has pressed anything, or has been answered. */
  what: 'asks' | 'reminds' | 'answered';
}

const TITLE = 'Ready?';
const ASKS = 'Press any button!';

/** What a match says while it waits for somebody to start it. It stays, and the countdown comes in its place. */
export default defineGraphic<Ready>({
  label: 'Ready?',
  place: 'banner',
  alone: true,
  samples: {
    'Asks and reminds': [{ what: 'asks' }, { what: 'reminds' }],
    'And is answered': [{ what: 'asks' }, { what: 'answered' }],
  },
  build() {
    const element = document.createElement('div');
    element.className = 'ready';
    element.role = 'img';
    element.ariaLabel = `${TITLE} ${ASKS}`;
    element.hidden = true;
    const lettering = createLettering([{ text: TITLE, tone: 'gold' }, { text: ASKS, tone: 'ice', size: 0.52 }], { edge: '#ff9d1f' });
    element.append(lettering.element);
    const move = (frames: Keyframe[], duration: number) => element.animate(frames, { duration, easing: 'ease-out' });

    return {
      element,
      show({ what }) {
        for (const animation of element.getAnimations()) animation.cancel();
        if (what === 'answered') {
          move(isCalm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ scale: 1 }, { scale: 1.12, offset: 0.4 }, { scale: 0 }], 200).onfinish = () => void (element.hidden = true);
          return;
        }
        element.hidden = false;
        if (isCalm()) return void (what === 'asks' ? move([{ opacity: 0 }, { opacity: 1 }], 200) : move([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], 1600));
        if (what === 'asks') return void move([{ scale: 0 }, { scale: 1.1, offset: 0.6 }, { scale: 1 }], 320);
        move([
          { transform: 'none' }, { transform: 'scale(1.06, 0.88)', offset: 0.12 }, { transform: 'translateY(-0.28em) scale(0.98, 1.06)', offset: 0.32 },
          { transform: 'scale(1.05, 0.92)', offset: 0.55 }, { transform: 'translateY(-0.1em)', offset: 0.75 }, { transform: 'none' },
        ], 900);
        lettering.hop(250, 28);
      },
    };
  },
});
