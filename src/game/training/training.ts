import { savedArenas } from '../../content/arena_files.ts';
import { cfg } from '../../content/config.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import type { Input } from '../input/input.ts';
import { type Plan, planGame } from '../setup.ts';
import { chooseClass } from './class.ts';
import { type Lesson, lessonCalled } from './course.ts';
import { learnt } from './kept.ts';
import { createLessonScreen, type LessonScreen } from './lesson_screen.ts';
import { createPracticeScreen, type PracticeScreen } from './practice_screen.ts';

/** Practice: the lessons, and playing about. `ask` in the address is a lesson to begin with. */
export function openTraining({ stage, menu, input, address, quality, change, playFree, onMusic, onHome }: {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  address: URLSearchParams;
  quality(): Quality;
  /** Sweeps the page away, changes what is there and sweeps it back: `change()` in main.ts. */
  change(behindTheWipe: () => void | Promise<void>, onSeen?: () => void): void;
  /** Puts practice without a coach on the page, behind the wipe. */
  playFree(plan: Plan, onExit: (stop: () => void) => void): Promise<void>;
  /** The menu's music goes with what is on the page now, or not. */
  onMusic(on: boolean): void;
  onHome(): void;
}, ask?: string | null): void {
  const mute = address.has('mute');
  const people = chooseClass();
  const arena = savedArenas().find(({ id }) => id === (address.get('arena') ?? cfg('arenas.default'))) ?? savedArenas()[0];
  if (!arena) throw new Error('There is no arena to practise in');
  let screen: PracticeScreen | LessonScreen | undefined;
  function clear() {
    screen?.dispose();
    screen = undefined;
    menu.replaceChildren();
  }

  function showLessons(from?: string, takeAway?: () => void) {
    change(async () => {
      takeAway?.();
      clear();
      onMusic(true);
      screen = createPracticeScreen({
        stage, menu, input, mute, from, quality: quality(), coach: people.coach, kept: learnt,
        onLesson: teach,
        onFree: () => change(() => {
          clear();
          onMusic(false);
          return playFree(planGame('practice', address), (stop) => showLessons(undefined, stop));
        }),
        onHome: () => change(() => {
          clear();
          onHome();
        }),
      });
      await screen.ready;
    }, () => screen?.begin());
  }

  function teach(lesson: Lesson) {
    change(async () => {
      clear();
      onMusic(false);
      screen = createLessonScreen(stage, {
        arena: arena!, people, input, mute, kept: learnt, first: lesson, luck: Number(address.get('seed') ?? Date.now() % 100_000),
        onLessons: () => showLessons(lesson.id),
      });
      await screen.ready;
    }, () => screen?.begin());
  }

  const wanted = lessonCalled(ask ?? null);
  if (wanted) teach(wanted);
  else showLessons();
}
