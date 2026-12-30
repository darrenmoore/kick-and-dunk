import { afterEach, describe, expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { savedCharacters, savedCoach } from '../../src/content/character_files.ts';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { tour } from '../../src/content/country_files.ts';
import { moveIds, teamIds } from '../../src/content/lookup.ts';
import { homeSide } from '../../src/game/campaign/match_plan.ts';
import { type Attempt, STILL } from '../../src/game/training/attempt.ts';
import { chooseClass } from '../../src/game/training/class.ts';
import { createCourse, type Lesson, lessonCalled, lessons } from '../../src/game/training/course.ts';
import { createLearnt } from '../../src/game/training/kept.ts';
import { planGame } from '../../src/game/setup.ts';
import { bestMoment } from '../../src/simulation/shot.ts';
import type { Command } from '../../src/simulation/types.ts';

const [arena] = savedArenas();
if (!arena) throw new Error('No arena');
const cast = { her: { id: 'ann', team: 'blue' }, them: { id: 'bo', team: 'red' }, keeper: { id: 'lee', team: 'red' }, mate: { id: 'mo', team: 'blue' } };
const course = (lesson: Lesson, seed = 1) => createCourse(lesson, { arena, cast, seed });
const SECONDS = cfg('game.simulation.stepsPerSecond');

afterEach(resetCfg);

/** Somebody who does as they are told: the button that the coach names, once it is there, and running only where the lesson is about running. */
function pupil({ button, her, match, isOffered, id }: Attempt, { hint }: Lesson, tick: number): Command {
  if (!isOffered) return STILL;
  const them = match.state.players.find(({ team }) => team !== her.team);
  const ahead = { x: Math.sin(her.facing), z: Math.cos(her.facing) };
  if (id === 'run-fast') return { ...STILL, move: ahead, run: true };
  if (id === 'tackle' && them) {
    const [x, z] = [them.position.x - her.position.x, them.position.z - her.position.z];
    const away = Math.hypot(x, z);
    return { ...STILL, move: { x: x / away, z: z / away }, pass: away < 1.2 && tick % 20 < 3 };
  }
  // Holds it until the bar is green, if that is what it says.
  if (/^(and )?hold/i.test(hint)) return { ...STILL, shoot: her.charge < bestMoment().from + 0.02 };
  return { ...STILL, [button]: tick % 20 < 3 };
}

/** Plays it until it is done, and answers what happened on the way. */
function learn(lesson: Lesson, seconds: number, hers = pupil, seed = 1, going = course(lesson, seed)) {
  const phases = [going.phase];
  const stars: number[] = [];
  let tick = 0;
  for (; tick < seconds * SECONDS && going.phase !== 'done'; tick++) {
    going.attempt.step(going.command(hers(going.attempt, lesson, tick)));
    going.stepped();
    if (phases.at(-1) !== going.phase) phases.push(going.phase);
    if (stars.at(-1) !== going.stars) stars.push(going.stars);
  }
  return { phases, stars };
}

describe('a lesson', () => {
  it('is there for every move that a team has', () => {
    expect(lessons().map(({ id }) => id)).toEqual(expect.arrayContaining([...cfg('tricks.usual')]));
    for (const { tell, name, hint } of lessons()) for (const text of [tell, name, hint]) expect(text).not.toBe('');
  });

  it.each(lessons().flatMap((lesson) => [1, 2, 3].map((seed) => [lesson.id, seed] as const)))('%s is shown, then done three times with only the button it names (luck %i)', (id, seed) => {
    const lesson = lessonCalled(id);
    if (!lesson) throw new Error(id);
    const { phases, stars } = learn(lesson, 60, pupil, seed);
    expect(phases).toEqual(['watch', 'try', 'done']);
    expect(stars).toEqual([0, 1, 2, 3]);
  });

  it.each(tour().flatMap((country) => [country.move, country.gold?.move].filter((id) => id !== undefined).map((id) => [id, country.id] as const)))('%s is done once with the captain of %s, in their arena', (id, place) => {
    const country = tour().find((each) => each.id === place);
    const lesson = lessonCalled(id);
    if (!country || !lesson) throw new Error(id);
    const { captain, arena: theirs } = homeSide(country);
    const { her, them, keeper, mate, coach } = chooseClass(captain);
    expect(coach).toBe(captain);
    expect(new Set([her, them, keeper, mate, coach].map((each) => each.id)).size).toBe(5);
    expect([them.team, keeper.team]).toEqual([country.team, country.team]);

    for (const seed of [1, 2]) {
      const { phases, stars } = learn(lesson, 30, pupil, seed, createCourse(lesson, { arena: theirs, cast: { her, them, keeper, mate }, seed, goes: 1 }));
      expect(phases).toEqual(['watch', 'try', 'done']);
      expect(stars).toEqual([0, 1]);
    }
  });

  it('is shown again to somebody who misses it, as often as she needs', () => {
    const header = lessonCalled('header');
    if (!header) throw new Error('header');
    const { phases, stars } = learn(header, 60, () => STILL);
    expect(phases.slice(0, 5)).toEqual(['watch', 'try', 'watch', 'try', 'watch']);
    expect(stars).toEqual([0]);
  });

  it('never ends by itself while she is still thinking', () => {
    const flick = lessonCalled('rainbow-flick');
    if (!flick) throw new Error('rainbow-flick');
    expect(learn(flick, 40, () => STILL).phases).toEqual(['watch', 'try']);
  });
});

describe('the coach', () => {
  it('is there, and never one of the players', () => {
    const coach = savedCoach(cfg('training.coach'));
    expect(coach).toMatchObject({ id: cfg('training.coach'), role: 'coach' });
    expect(savedCharacters().map(({ id }) => id)).not.toContain(coach?.id);
    expect(teamIds().map((id) => savedCharacters().filter(({ team }) => team === id).length).reduce((all, each) => all + each)).toBe(savedCharacters().length);
  });
});

describe('what she has learnt', () => {
  const store = (start?: string) => {
    let kept = start ?? null;
    return { getItem: () => kept, setItem: (_: string, value: string) => { kept = value; } };
  };

  it('is still there the next day, and never less', () => {
    const [place, dodge = ''] = [store(), moveIds().find((id) => id === 'dodge')];
    createLearnt(() => place).earned(dodge, 3);
    createLearnt(() => place).earned(dodge, 1);
    expect(createLearnt(() => place).now().stars).toEqual({ dodge: 3 });
  });

  it('asks once whether she wants to learn first, and never somebody who has', () => {
    const [once, before] = [store(), store()];
    expect(createLearnt(() => once).mayAsk()).toBe(true);
    createLearnt(() => once).asked();
    expect(createLearnt(() => once).mayAsk()).toBe(false);
    createLearnt(() => before).earned('dodge', 1);
    expect(createLearnt(() => before).mayAsk()).toBe(false);
  });

  it('starts afresh when it cannot be read', () => {
    expect(createLearnt(() => store('{"one":{"stars":{"dodge":"many","header":2},"asked":7}}')).now()).toEqual({ stars: { header: 2 }, asked: false });
  });
});

it('playing about is only her, with nobody in the way and no clock', () => {
  const { cast, start } = planGame('practice', new URLSearchParams('seed=1'));
  expect(cast).toHaveLength(1);
  expect(start().match.state.clock).toBeNull();
});

it('every lesson is behind one of the cards on the first page, and none of the cards is empty', () => {
  expect(new Set(lessons().map(({ group }) => group))).toEqual(new Set(Object.keys(cfg('training.groups'))));
});
