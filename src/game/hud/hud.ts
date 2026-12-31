import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import { move, moveIds, team } from '../../content/lookup.ts';
import bigWords, { type BigWords, readyBigWords } from '../../presentation/graphics/big-words.ts';
import countdown from '../../presentation/graphics/countdown.ts';
import scoreboard from '../../presentation/graphics/scoreboard.ts';
import { addGraphic } from '../../presentation/library/graphic.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import { steeredBy } from '../../simulation/steering.ts';
import type { Clock, Match, MatchEvent, MatchRules, MatchSetup, MatchState, Side } from '../../simulation/types.ts';
import { countOf } from '../countdown.ts';
import type { Hands } from '../input/input.ts';
import { volumes } from '../sound.ts';
import { createSteadyHints } from './hints.ts';
import { createHintsPanel } from './hints_panel.ts';
import { createHype } from './hype.ts';
import { createPhrases } from './phrases.ts';
import './hud.css';

/** Said when play stops or changes. */
const CALLS = { 'half-time': 'Half time', 'golden-goal': 'Golden goal!\nNext one wins!', 'full-time': 'Full time!' };
const CALL_COLOR = '#ffc21f', SAVE_COLOR = '#3fe6ff';
/** So near: over the bar, off the post or round the rim. */
const OOOH: BigWords = { text: 'Oooh!', color: '#ff8a3d', small: true };
const LEGS = 'Through\nthe legs!';
const SUPER_COLOR = '#c04bff';

/** Not the big gold words of her own team, or she would think that it was good news. */
const theyScore = (id: string): BigWords => ({ text: `${team(id).label} scores!`, color: team(id).player.shirt, tone: 'own', small: true });

/** Which super somebody else begins, so that she knows what is coming. */
const theySuper = (id: string, which: string): BigWords => ({ text: `${move(which).name}!`, color: team(id).player.shirt, tone: 'own', small: true });
const isSuper = (id: string) => momentCalled(move(id).moment)?.super === true;

const saved = (text: string): BigWords => ({ text, color: SAVE_COLOR, small: true });

const pointsOf = (score: Readonly<Record<string, number>>, id: string) => score[id] ?? 0;

export interface HudPerson {
  id: string;
  team: string;
  name: string;
  color: string;
  hands: Hands;
  /** May take over a teammate. */
  changes?: boolean;
}

interface HudOptions {
  /** One for practice, or two: hers first, on the left. */
  teams: readonly string[];
  /** Everybody whom a person plays, her first, and what they have in their hands. */
  people: readonly HudPerson[];
  onPause: () => void;
  /** What the match is played to, for the words over the clock. */
  rules?: MatchRules;
  /** The end where she scores, if it is only one. */
  goal?: Side;
  /** The moves of each team, as the match was told. */
  moves?: MatchSetup['moves'];
  /** Something unexpected may happen, which it says in big words. */
  surprises?: boolean;
  /** For the words. Never the match's own luck. */
  luck?: number;
}

/** What is on top of the picture: the score, the clock, the buttons to press, and big words when something happens. */
export function createHud({ teams, people, onPause, rules, goal = 'right', moves = {}, surprises = false, luck = 1 }: HudOptions) {
  const [left = '', right] = teams;
  const spoken = el('p', { className: 'spoken' });
  spoken.setAttribute('role', 'status');
  const isShared = people.length > 1;
  /** Whose scores are good news: hers, and those of whoever plays against her. */
  const cheered = [...new Set([left, ...people.map((each) => each.team)])];
  const isCheered = (id: string) => cheered.includes(id);
  const panels = people.map(({ id, name, color, hands, changes }) => ({ id, steady: createSteadyHints(), panel: createHintsPanel(hands, isShared ? { name, color } : undefined, { changes }) }));
  const pause = el('button', { type: 'button', ariaLabel: 'Pause', title: 'Pause' });
  pause.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14M17 5v14" /></svg>';
  const mute = el('button', { type: 'button' });
  const element = el('div', { className: 'hud' }, spoken, ...panels.map(({ panel }) => panel.element), el('div', { className: 'corner' }, mute, pause));
  const board = addGraphic(element, scoreboard);
  board.element.ariaHidden = 'true';
  element.classList.toggle('shared', isShared);
  const words = addGraphic(element, bigWords);
  const count = addGraphic(element, countdown);

  // While the loading picture is still up.
  const phrases = createPhrases(luck);
  const supers = moveIds().filter((id) => Object.values(moves).some((all) => all.includes(id)) && isSuper(id));
  const awayFrom = (side: Side): Side => (side === 'left' ? 'right' : 'left');
  /** One for each team with a person in it, at their own side of the picture. */
  const hypes = cheered.flatMap((id) => {
    const its = moves[id] ?? [];
    return its.length ? [{ team: id, hype: createHype(element, { team: id, scoresIn: id === left ? goal : awayFrom(goal), supers: its.filter(isSuper), isLeft: cheered.length > 1 && id === left }) }] : [];
  });
  const shirtOf = (id: string) => team(id).player.shirt;
  const scoredBy = (id: string, of: string, text: string, points?: number): BigWords => ({ text, points, color: isSuper(id) ? SUPER_COLOR : shirtOf(of) });
  const trickSaid = (text: string, of: string): BigWords => ({ text, color: shirtOf(of), small: true });
  const scores = cheered.flatMap((of) => [...(['goal', 'hoop', 'longHoop'] as const).flatMap(phrases.all), LEGS].map((text) => ({ text, color: shirtOf(of) })));
  const byMove = cheered.flatMap((of) => (moves[of] ?? []).flatMap((id) => phrases.allForMove(id).map((text) => (move(id).scored === null ? trickSaid(text, of) : scoredBy(id, of, text)))));
  // With two teams to cheer for, it says by its colour whose.
  const ready = (of: string): BigWords => ({ text: phrases.say('ready'), color: cheered.length > 1 ? shirtOf(of) : CALL_COLOR, small: true });
  const theirs = right === undefined || isCheered(right) ? [] : [theyScore(right)];
  const calls = rules ? Object.values(CALLS).map((text) => ({ text, color: CALL_COLOR })) : [];
  const saves = phrases.all('save').map(saved);
  const coming = supers.flatMap((id) => teams.map((each) => theySuper(each, id)));
  const looks: Readonly<Record<string, { color: string } & Partial<Record<string, string | null>>>> = surprises ? cfg('surprises.looks') : {};
  /** What it says as a surprise comes, is there or is taken. Nothing for most of them. */
  const surpriseSaid = (id: string, stage: string): BigWords | undefined => {
    const look = looks[id];
    const text = look?.[stage];
    return look && text ? { text, color: look.color, small: true } : undefined;
  };
  const surprising = Object.keys(looks).flatMap((id) => ['coming', 'here', 'taken'].flatMap((stage) => surpriseSaid(id, stage) ?? []));
  for (const each of [...scores, ...surprising, ...byMove, ...theirs, ...saves, OOOH, ...calls, ...hypes.map((each) => ready(each.team)), ...coming]) readyBigWords(each);

  pause.addEventListener('click', onPause);
  mute.addEventListener('click', () => volumes.set({ muted: !volumes.get().muted }));
  // Otherwise a click would leave the button focused, and the next Space or Enter in play would press it again.
  for (const button of [pause, mute]) button.addEventListener('pointerup', () => button.blur());
  let shownMuted: boolean | undefined;
  function showMute() {
    const { muted } = volumes.get();
    if (muted === shownMuted) return;
    shownMuted = muted;
    mute.ariaLabel = mute.title = muted ? 'Sound on' : 'Sound off';
    mute.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500Z" />${
      muted ? '<path d="m16 9 5 6m0-6-5 6" />' : '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />'}</svg>`;
  }

  /** The words over the clock, and the seconds under them if it is counting down to something. */
  function timeLeft({ half, seconds, golden }: Clock): { period: string; seconds?: number } {
    if (golden) return { period: 'Next one wins' };
    if (rules && !rules.secondsPerHalf) return { period: rules.targetScore ? `First to ${rules.targetScore}` : 'Playing' };
    if (rules?.halves === 1) return { period: 'Time left', seconds };
    return { period: half === 1 ? '1st half' : '2nd half', seconds };
  }

  let shownBoard = '';
  function showScore({ score, clock }: MatchState) {
    const { period, seconds } = clock ? timeLeft(clock) : { period: undefined };
    const whole = seconds === undefined ? undefined : Math.ceil(seconds);
    const wanted = [pointsOf(score, left), right && pointsOf(score, right), period, whole].join();
    if (wanted === shownBoard) return;
    shownBoard = wanted;
    board.show({
      left: { team: left, score: pointsOf(score, left) },
      right: right === undefined ? undefined : { team: right, score: pointsOf(score, right) },
      period,
      seconds: whole,
    });
    const said = teams.map((id) => `${team(id).label} ${pointsOf(score, id)}`).join(', ');
    if (spoken.textContent !== said) spoken.textContent = said;
  }

  /** The team that scored last, if it is one to cheer for. */
  let scoredLast: string | undefined;

  const isTalking = () => words.element.getAnimations().some(({ playState }) => playState === 'running');
  /** "Super ready!" waits until the slam dunk that filled the bar has been read. */
  const toTell = new Set<string>();
  /** What the last picture was of. The teams in it never change. */
  let last: MatchState | undefined;

  let counted = 0;
  function countDown(clock: Clock) {
    const left = countOf(clock);
    if (left === undefined || left === counted) return;
    // "Half time" is in the same place, and is read first.
    if (isTalking()) return;
    counted = left;
    count.show({ left });
  }

  let still = false;
  /** The browser moves the big words by itself, so they have to be told when the match is paused. */
  function holdWords(hold: boolean) {
    if (hold === still) return;
    still = hold;
    for (const animation of [words.element, count.element, ...hypes.flatMap(({ hype }) => hype.elements)].flatMap((shown) => shown.getAnimations({ subtree: true }))) {
      // One that is over would begin again when the match goes on, and shout GOAL! for nothing.
      if (hold) {
        if (animation.playState === 'running') animation.pause();
      } else if (animation.playState === 'paused') animation.play();
    }
  }

  return {
    element,
    onEvent(event: MatchEvent) {
      for (const { hype } of hypes) hype.onEvent(event);
      if (event.type === 'goal' || event.type === 'hoop') {
        scoredLast = isCheered(event.team) ? event.team : undefined;
        if (!scoredLast) return words.show(theyScore(event.team));
        const by = event.move;
        const usual = () => phrases.say(event.type === 'goal' ? 'goal' : event.long ? 'longHoop' : 'hoop');
        // From far away is what makes a long one special, whichever way it was thrown.
        const text = by === undefined || (event.long && !isSuper(by)) ? usual() : phrases.sayMove(by) ?? usual();
        // The scoreboard says +1 by itself. More than that is worth shouting about.
        const points = event.points > 1 ? event.points : undefined;
        words.show(by === undefined ? { text, points, color: shirtOf(event.team) } : scoredBy(by, event.team, text, points));
      } else if (event.type === 'fooled') {
        // In place of "Goal!", which came just before it. The keepers of her own team are not laughed at.
        if (event.how === 'legs' && scoredLast) words.show({ text: LEGS, color: shirtOf(scoredLast) });
      } else if (event.type === 'save') {
        words.show(saved(phrases.say('save')));
      } else if (event.type === 'near-miss') {
        words.show(OOOH);
      } else if (event.type === 'trick') {
        // One that scores is said when it goes in.
        const text = isCheered(event.team) && move(event.move).scored === null && !isTalking() ? phrases.sayMove(event.move) : undefined;
        if (text) words.show(trickSaid(text, event.team));
      } else if (event.type === 'surprise') {
        const said = surpriseSaid(event.surprise, event.stage);
        // What somebody of the others has got is not for her.
        if (said && !(event.stage === 'taken' && !isCheered(event.team))) words.show(said);
      } else if (event.type === 'hype-full') {
        if (isCheered(event.team)) toTell.add(event.team);
      } else if (event.type === 'move' && event.stage === 'start') {
        const theirTeam = last?.players.find(({ id }) => id === event.player)?.team;
        const isPerson = last !== undefined && people.some(({ id }) => last !== undefined && steeredBy(last, id) === event.player);
        if (!isPerson && theirTeam !== undefined && isSuper(event.move)) words.show(theySuper(theirTeam, event.move));
      } else if (event.type === 'whistle') {
        if (event.why !== 'kick-off') words.show({ text: CALLS[event.why], color: CALL_COLOR });
        else if (counted) count.show({ left: 0 });
        counted = 0;
      }
    },
    /** `seconds` is how much of the match has gone by since the last picture: 0 while it is paused. */
    update({ state, passNow }: Match, seconds: number) {
      last = state;
      showScore(state);
      if (state.clock) countDown(state.clock);
      const supersNow = new Set<string>();
      for (const { id, steady, panel } of panels) {
        const mine = steeredBy(state, id);
        const now = steady(state, mine, passNow(mine), seconds);
        panel.show(now);
        if (now.special?.tone === 'super') supersNow.add(id);
      }
      for (const { team: of, hype } of hypes) {
        const ids = people.filter((each) => each.team === of).map(({ id }) => id);
        hype.update(state, ids.map((id) => steeredBy(state, id)), ids.some((id) => supersNow.has(id)));
      }
      const [full] = toTell;
      if (full !== undefined && (state.clock === null || state.clock.phase === 'play') && !isTalking()) {
        toTell.delete(full);
        // Somebody of hers may have used it already.
        if (state.hype[full]?.full === 1) words.show(ready(full));
      }
      showMute();
      holdWords(seconds === 0);
    },
  };
}
