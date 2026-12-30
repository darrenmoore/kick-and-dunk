import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import type { Country } from '../../content/country.ts';
import { move } from '../../content/lookup.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { dances, type Dance } from '../ending/dances.ts';
import type { OwnEnding } from '../ending/ending.ts';
import { FIREWORKS_NEED, setOffFireworks } from '../ending/fireworks.ts';
import type { Outcome } from '../ending/outcome.ts';
import { parties, type Party, type Place, type Stage } from '../ending/party.ts';
import { gameAudio } from '../sound.ts';
import { createBubble } from './bubble.ts';
import { replay } from './buttons.ts';
import { ICONS } from './icons.ts';
import { homeSide, othersMet } from './match_plan.ts';
import { createStampPage } from './passport.ts';
import type { Progress } from './progress.ts';

const danceCalled = (name: string): Dance => Object.entries(dances).find(([id]) => id === name)?.[1] ?? dances.robot;

/** Where the captains stand when she lifts the cup: whoever she has just beaten, and then everybody she met on the way. She is in the middle. */
const CAPTAINS: readonly Place[] = [
  { clip: 'clap', face: 'happy', at: { x: 1.42, z: 5 }, turn: -0.12 },
  { clip: 'cheer', face: 'laughing', at: { x: -1.42, z: 5 }, turn: 0.12 },
  { clip: 'cheer', face: 'happy', at: { x: -2.75, z: 4.4 }, turn: 0.2 },
  { clip: 'cheer', face: 'laughing', at: { x: 2.75, z: 4.4 }, turn: -0.2 },
  { clip: 'cheer', face: 'happy', at: { x: -4.1, z: 3.4 }, turn: 0.3 },
  { clip: 'cheer', face: 'laughing', at: { x: 0.95, z: 2.2 }, turn: 0 },
  { clip: 'cheer', face: 'happy', at: { x: -0.95, z: 2.2 }, turn: 0 },
];

/** The captain is one of the team here, so that they are carried off by balloons as well. */
const together = (stage: Stage): Stage => ({ ...stage, mates: [...stage.mates, ...stage.others], others: [] });

/** The end of the tour: she is in the middle with the cup, and the captains of all the countries beside her dance one after the other. */
function crowning(countries: readonly Country[]): Party {
  const gold = { color: '#ffc531' };
  return {
    label: 'World Champions',
    ending: 'won',
    view: () => cfg('tour.after.cup'),
    places: {
      mine: { clip: 'liftUp', face: 'laughing', at: { x: 0, z: 5.2 }, turn: 0 },
      mates: [{ clip: 'celebrate', face: 'laughing', at: { x: 4.1, z: 3.4 }, turn: -0.3 }],
      others: CAPTAINS,
    },
    needs: { ...FIREWORKS_NEED, 'giant-cup': 1, 'floor-rings': 1 },
    begin(stage) {
      stage.effect('giant-cup', { x: 0, y: cfg('ending.parties.cup.overHands'), z: 0 }, {}, { who: stage.mine, by: 'hands' });
      stage.in(cfg('ending.parties.cup.lands'), () => {
        stage.sound('dunk');
        if (stage.effects > 0 && !stage.calm) stage.effect('floor-rings', { ...this.places.mine.at, y: 0 }, gold);
      });
      setOffFireworks(stage, 0);
      const captains = stage.others.map((id) => ({ id, ...danceCalled(countries.find((each) => homeSide(each).captain.id === id)?.shows.dance ?? '') }));
      // Each does their own, and by the end of the first round everybody is dancing.
      captains.forEach(({ id, clip, face }, i) => stage.in(2.4 + i * cfg('tour.after.captainsDanceEverySeconds'), () => {
        stage.play(clip, id);
        stage.face(face, id);
      }));
    },
  };
}

/**
 * She dances on the left with the captain beside her, and the passport comes down on the right. What goes off is what this country likes
 * best, taken from the parties after any other match. Only who stands where is ours, because of the passport and what the captain says.
 */
function winning({ shows }: Country): Party {
  const named = shows.party !== undefined && Object.hasOwn(parties, shows.party) ? parties[shows.party] : undefined;
  const favourite = named?.ending === 'won' ? named : undefined;
  return {
    label: 'A stamp',
    ending: 'won',
    view: () => cfg('tour.after.won'),
    places: {
      mine: { clip: 'cheer', face: 'laughing', at: { x: -0.42, z: 5.7 }, turn: 0.2 },
      mates: [{ clip: 'cheer', face: 'happy', at: { x: -2.05, z: 3.7 }, turn: 0.35 }],
      others: [{ clip: 'clap', face: 'happy', at: { x: 1.02, z: 5.2 }, turn: -0.12 }],
    },
    // The captain goes wherever she does, or what they say would not be beside them.
    moves: favourite?.moves && ((who, seconds, calm) => favourite.moves?.(who.side === 'others' ? { side: 'mine', i: 0 } : who, seconds, calm)),
    follows: favourite?.follows,
    needs: favourite?.needs ?? FIREWORKS_NEED,
    begin(stage) {
      const [captain] = stage.others;
      if (favourite) favourite.begin(together(stage));
      else {
        stage.dance();
        setOffFireworks(stage, 1);
        stage.cheer();
      }
      // With their hands full they cannot dance.
      if (favourite?.still) return;
      // The captain does their own dance, once their words have been read.
      const { clip, face } = danceCalled(shows.dance);
      stage.in(3.4, () => {
        if (!captain) return;
        stage.play(clip, captain);
        stage.face(face, captain);
      });
    },
  };
}

/**
 * What comes after a match of the campaign, for `createEnding()`: the stamp in her passport and the captain's kind words, or the captain
 * who runs over for a high five and "Again?".
 */
export function afterMatch({ country, countries, outcome, progress, isNew, isGold, mute, onAgain, onMap, onLearn }: {
  country: Country;
  countries: readonly Country[];
  outcome: Outcome;
  /** With this match in it. */
  progress: Progress;
  /** The stamp was not there yet. */
  isNew: boolean;
  /** The gold one was not there yet. */
  isGold: boolean;
  mute: boolean;
  onAgain(): void;
  onMap(): void;
  /** The captain has a move for her. Left out when there is nothing to learn. */
  onLearn?(): void;
}): { own: OwnEnding; outcome: Outcome } {
  const { captain, arena, lines } = homeSide(country);
  const won = outcome.result.ending === 'won';
  const cup = won && country.cup === true;
  const met = cup ? othersMet(countries.filter(({ id }) => progress.stamps.includes(id)), country).map((each) => each.captain) : [];
  const sound = (id: string) => mute || gameAudio().play(id);
  const times = cfg('tour.after');
  const again = { name: won ? 'Again' : 'Again!', icon: ICONS.again, onPress: onAgain };
  const map = { name: onLearn ? 'Later' : won ? 'Next' : 'Map', icon: ICONS.plane, onPress: onMap };
  const goodGame = parties['good-game'];
  if (!goodGame) throw new Error('The party "good-game" has gone, and losing on the tour needs it');

  return {
    outcome: {
      ...outcome,
      // The captain comes first, because the first of them is the one beside her.
      others: [captain, ...(cup ? met : outcome.others.filter(({ id }) => id !== captain.id))],
    },
    own: {
      arena,
      shine: country.shine,
      skyFrom: cfg('tour.skyFrom'),
      party: cup ? crowning(countries) : won ? winning(country) : { ...goodGame, street: undefined },
      ...(won ? cup ? { words: 'Champions!' } : {} : { words: 'So close!' }),
      others: cup ? CAPTAINS.length : won ? 1 : 2,
      choices: onLearn ? [{ name: 'Learn it!', icon: ICONS.star, onPress: onLearn }, map] : won ? [map, again] : [again, map],
      listenAfterSeconds: won ? times.listenAfterSeconds : times.lostListenAfterSeconds,
      begin(screen, later) {
        screen.classList.add('after');
        screen.style.setProperty('--shake', String(times.shake));
        later(won ? times.bubbleAfterSeconds : times.lostBubbleAfterSeconds, () => {
          const bubble = createBubble(captain, won ? lines.won : lines.lost);
          screen.append(bubble);
          sound('combo');
          // Out of the way of everybody who came. The stamp is on the next page.
          if (cup) later(times.cupBubbleSeconds, () => bubble.classList.add('said'));
        });
        if (cup) screen.classList.add('cup');
        if (!won || cup) return;
        const page = createStampPage(countries, isGold ? { ...progress, gold: progress.gold.filter((id) => id !== country.id) } : progress, { without: country.id });
        // The gold one is worth more words, and what comes with it is on the button.
        const name = isNew && !isGold && onLearn && country.move !== undefined ? move(country.move).name : undefined;
        const says = isGold ? 'Gold stamp!' : name && `New move: ${name}`;
        later(times.passportAfterSeconds, () => {
          screen.append(el('div', { className: 'passport one-page' }, page.element, ...(says ? [el('p', { className: `new-move${isGold ? ' golden' : ''}` }, says)] : [])));
          sound('dodge');
        });
        later(times.stampAfterSeconds, () => {
          page.land(country);
          if (!isCalm()) replay(screen, 'shaken');
          sound('dunk');
          sound('big-shot');
        });
        if (isGold) later(times.goldAfterSeconds, () => {
          page.gild(country);
          sound('perfect');
          sound('crowd-wow');
        });
      },
    },
  };
}
