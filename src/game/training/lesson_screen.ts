import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { facesOf } from '../arcade/faces.ts';
import { openPauseCard } from '../hud/pause_card.ts';
import type { Input } from '../input/input.ts';
import { capFor, runCaps } from '../input/key_caps.ts';
import { openMenu } from '../menus/navigate.ts';
import { pictureButton, replay } from '../menus/pieces/button.ts';
import { overPage } from '../menus/pieces/page.ts';
import { gameAudio } from '../sound.ts';
import type { Cast } from './attempt.ts';
import type { Class } from './class.ts';
import { type Course, createCourse, FIRST_STEPS, type Lesson, lessonAfter, lessons } from './course.ts';
import { firstSteps } from './first_steps.ts';
import type { KeptLearnt } from './kept.ts';
import { createStage } from './stage.ts';
import { createBigStars, createStars } from './stars.ts';
import { STARS } from './turns.ts';
// How a picture fills the page.
import '../tuning/tuning.css';
import './training.css';

/** One lesson after another on the pitch: the coach does it, she does it three times, and then the next one is chosen already. */
export function createLessonScreen(container: HTMLElement, { arena, people, input, mute, kept, first, luck, goes = STARS, nextAfter = lessonAfter, hasHype = ({ group }) => group !== FIRST_STEPS, goesOn = false, onLessons }: {
  arena: Arena;
  people: Class;
  input: Input;
  mute: boolean;
  kept: Pick<KeptLearnt, 'now' | 'earned'>;
  first: Lesson;
  /** For who stands where, a little. */
  luck: number;
  /** How often she has to do each. */
  goes?: number;
  /** What there is to learn after one. */
  nextAfter?(id: string): Lesson | undefined;
  /** Whether the bar is there. Without a trick, or a super to come, there is nothing to fill it for. */
  hasHype?(lesson: Lesson): boolean;
  /** What comes after the last one is another page, as on the tour, and not the way back to where she was. */
  goesOn?: boolean;
  /** Back to where she came from, or on. */
  onLessons(): void;
}) {
  const { her, them, keeper, mate, coach } = people;
  const cast: Cast = { her, them, keeper, mate };
  let lesson = first;
  let course: Course = createCourse(lesson, { arena, cast, seed: luck, goes });
  let shown: Course['attempt'] | undefined;
  let phase: Course['phase'] | undefined;
  let stars = 0;
  /** Everybody stands still for a moment first, so that there is time to see who is where. */
  let startsAt = 0;
  let isStopped = true;
  let closeCard: (() => void) | undefined;
  const sound = (id: string) => mute || gameAudio().play(id);

  const screen = el('div', { className: 'play' });
  container.append(screen);
  const stage = createStage(screen, {
    arena, cast: [her, them, keeper, mate], coach, input,
    commands() {
      const hers = course.command(input.command());
      return { hers, friends: hers };
    },
    pace: () => (isStopped || performance.now() < startsAt ? 0 : course.pace()),
    onStep() {
      course.stepped();
      show();
    },
    onPause: pause,
  });

  const words = el('p', { role: 'status' });
  const says = el('div', { className: 'coach-says' }, words);
  const face = facesOf([coach]).get(coach.id);
  if (face) says.prepend(el('img', { src: face, alt: '' }));
  const line = el('div', { className: 'lesson-line' });
  const layer = el('div', { className: 'lesson' }, says, line);
  stage.picture.append(layer);
  stage.picture.classList.add('teaching');

  function tell(text: string) {
    if (words.textContent === text) return;
    words.textContent = text;
    replay(says, 'speaks');
  }

  let written = '';
  function write(tone: string, ...parts: (string | HTMLElement)[]) {
    const key = [tone, course.stars, ...parts.map((part) => (typeof part === 'string' ? part : part.outerHTML))].join();
    if (key === written) return;
    written = key;
    line.dataset.tone = tone;
    line.replaceChildren(...parts.map((part) => (typeof part === 'string' ? el('span', {}, part) : part)), createStars(course.stars, goes));
  }

  /** What there is to say about how it is going. */
  function show() {
    if (course.attempt !== shown && course.phase !== 'done') {
      shown = course.attempt;
      startsAt = performance.now() + cfg('training.seconds.settle') * 1000;
      input.startFresh();
      stage.play(shown);
    }
    if (course.stars > stars) {
      stars = course.stars;
      kept.earned(lesson.id, stars);
      sound('perfect');
      stage.coach?.play(stars < goes ? 'clap' : 'cheer');
    }
    if (course.phase !== phase) {
      if (course.phase === 'watch') tell(phase === undefined ? `Watch me! ${lesson.tell}` : 'No problem! Watch me once more.');
      else if (course.phase === 'try') tell(`Your turn! ${lesson.tell}`);
      phase = course.phase;
      if (phase === 'done') return finish();
    }
    const cap = capFor(input, lesson.button);
    if (phase === 'watch') return write(course.standing === 'done' ? 'now' : 'watch', 'Watch!', cap);
    if (course.standing === 'done') return write('yes', course.stars >= STARS ? 'Three stars!' : course.stars >= goes ? 'You did it!' : 'Yes!');
    if (course.standing === 'missed') return write('soon', 'Nearly! Once more…');
    if (course.standing === 'soon') return write('soon', 'Get ready…', cap);
    // Where she has to run, with what as well.
    if (firstSteps[lesson.id]?.runs) return write('now', ...runCaps(input), '+', cap, lesson.hint);
    write('now', 'Press', cap, lesson.hint);
  }

  function begin(next: Lesson) {
    closeCard?.();
    lesson = next;
    course = createCourse(lesson, { arena, cast, seed: luck, goes });
    shown = phase = undefined;
    stars = 0;
    isStopped = false;
    stage.picture.classList.toggle('no-hype', !hasHype(lesson));
    layer.hidden = false;
    show();
  }

  /** From the card. It goes away at once and nothing can be stopped any more, because she may press twice before the next page is there. */
  function leave() {
    isStopped = true;
    closeCard?.();
    onLessons();
  }

  /** All her stars, and what comes next. */
  function finish() {
    const next = nextAfter(lesson.id);
    const has = kept.now().stars;
    const knowsAll = goes === STARS && lessons().every(({ id }) => (has[id] ?? 0) >= STARS);
    const card = overPage(input, 'Well done', el('div', { className: 'pause-card well-done' },
      createBigStars(goes),
      el('h2', { className: 'dialog-title' }, 'Well done!'),
      el('p', {}, !next && knowsAll ? cfg('training.allDone') : lesson.cheer),
      ...(next ? [pictureButton(`Next: ${next.name}`, 'go', 'yellow', () => begin(next))] : goesOn ? [pictureButton('Next', 'go', 'yellow', leave)] : []),
      pictureButton('Again', 'again', 'purple', () => begin(lesson))));
    layer.hidden = true;
    stage.picture.append(card);
    sound('crowd-cheer');
    const closeMenu = openMenu(card, { input, back: leave });
    // It was the last one, so the way on is out.
    if (!next && !goesOn) card.querySelector<HTMLElement>('[data-back]')?.focus();
    closeCard = () => {
      closeCard = undefined;
      closeMenu();
      card.remove();
    };
  }

  function pause() {
    if (isStopped || closeCard) return;
    isStopped = true;
    stage.picture.classList.add('paused');
    if (!mute) gameAudio().setHype(0);
    openPauseCard(stage.picture, {
      input,
      onCarryOn() {
        isStopped = false;
        stage.picture.classList.remove('paused');
        if (!mute) gameAudio().setHype(1);
        input.startFresh();
      },
      onStop: onLessons,
    });
  }
  const onHidden = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onHidden);

  return {
    ready: stage.ready(),
    begin() {
      if (!mute) {
        gameAudio().stop('menu-music');
        gameAudio().play('match-music');
      }
      begin(first);
    },
    dispose() {
      isStopped = true;
      document.removeEventListener('visibilitychange', onHidden);
      closeCard?.();
      if (!mute) {
        gameAudio().stop('match-music');
        gameAudio().setHype(1);
      }
      stage.dispose();
      screen.remove();
    },
  };
}
export type LessonScreen = ReturnType<typeof createLessonScreen>;
