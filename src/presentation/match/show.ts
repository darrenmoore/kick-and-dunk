import { Group, MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { team } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';
import { surpriseCalled } from '../../simulation/surprises/index.ts';
import type { BallState, MatchEvent, MatchState, PlayerState, Vec3 } from '../../simulation/types.ts';
import { disposeAll } from '../arena/dispose.ts';
import type { Quality } from '../arena/piece.ts';
import { createEffectPlayer } from '../library/effect_player.ts';
import { EXCLAIMS } from '../effects/exclaim.ts';
import { behindBall } from '../effects/shared/behind_ball.ts';
import { effects as allEffects } from '../library/registry.ts';
import { CLOSE_CALLS_MADE, type CloseCallShown, createCloseCallView } from './close_calls.ts';
import { floatOf, isSuper, lookOf, moveOf } from './move_looks.ts';
import { createRainbowTrail } from './rainbow_trail.ts';
import { createTrail, type Trail } from './trail.ts';

/** Where in the picture a firework bursts, from -1 to 1: beside the scoreboard, never behind it. */
const SKY = { inner: 0.4, outer: 0.88, low: 0.52, high: 0.8 };
/** Behind the far fence, in metres. */
const BEHIND = 1.5;
const CANNON_EVERY = 0.22;
const GOLD = '#ffc531';
/** Metres from the ball to whoever it has just knocked over. */
const SEES_STARS = 1.5;
/** How many of each are made before play, so that none has to be made in the middle of it. Two scores in a row need these. */
const MADE = {
  'score-burst': 2, 'hoop-rings': 2, 'floor-rings': 2, 'goal-confetti': 6, 'confetti-rain': 2, 'light-beams': 2, firework: 10,
  fountain: 14, 'kick-burst': 3, 'spark-hit': 8, 'dust-puff': 8, 'sky-picture': 1, 'charge-glow': 2, 'rocket-blast': 2, 'hoop-slam': 2, scorch: 2,
  'ground-crack': 2, exclaim: 8, ...CLOSE_CALLS_MADE,
};

/** Streaks behind somebody in a move: how high each one is, and how far to the side. */
const LINES = [{ up: 0.3, side: 0.22 }, { up: 1.05, side: -0.1 }, { up: 0.65, side: -0.32 }];

type ScoreEvent = Extract<MatchEvent, { type: 'goal' | 'hoop' }>;

/** How much of a show somebody wants to see. */
export interface ShowSettings {
  /** From 0 to 1: how much goes off after a score. */
  effects: number;
  /** Nothing sweeps about or slows down. */
  calm: boolean;
}

/**
 * Everything that glows, sparks and bursts during a match. It hears what happened and decides which effects
 * from effects/ go off, where and when. It only ever reads the match.
 */
export function createShow({ arena, camera, home = camera, quality, settings, myTeam, numberOf, onFirework }: {
  arena: Arena;
  /** The party is for this one, or for both when two people play each other. */
  myTeam: string | readonly string[];
  camera: PerspectiveCamera;
  /** Sees the whole pitch, wherever the other one is. Fireworks are for that picture, because it is on its way there after a score. */
  home?: PerspectiveCamera;
  quality: Quality;
  settings(): ShowSettings;
  /** What somebody has on their shirt. */
  numberOf?(id: string): number | undefined;
  /** As one sets off, for its sound. */
  onFirework?(): void;
}) {
  const isOurs = (id: string | undefined) => id !== undefined && [myTeam].flat().includes(id);
  const object = new Group();
  const player = createEffectPlayer(object, quality);
  const random = createRandom(2);
  const trails = new Map<string | number, Trail>();
  /** The balls hit at the best moment, until something stops them, and the seconds until each one's next spark. */
  const burning = new Map<number, number>();
  /** The same for the balls that were held too long: puffs of smoke. */
  const smoking = new Map<number, number>();
  /** Seconds until the next puff of dust, for each player. */
  const dust = new Map<string, number>();
  const between = (min: number, max: number) => min + random() * (max - min);

  let waiting: { after: number; run(): void }[] = [];
  /** The same, while something else is seen. */
  let kept: typeof waiting = [];
  let sinceScore = Infinity;
  let streak = 0;
  let slowFor = 0;
  let slow: { speed: number; backSeconds: number } = cfg('effects.slowMotion');
  /** From 0 to 1: how exciting the match is. */
  let excitement = 0;
  /** By ball, what the move that sent it has it draw behind it. */
  const drawing = new Map<number, string>();
  /** By player, a move that ends when they come down. */
  const landing = new Map<string, string>();
  /** What goes along with somebody, over their head. */
  let signs: { who: string; shown: ReturnType<typeof player.play> }[] = [];
  /** How fast a move lets the match run, and the real seconds that everything stands still because it has just hit the ball. */
  let hold = 1;
  let stopped = 0;
  /** The last picture in the sky, and how many scores ago. */
  let pictured = { name: '', ago: 1 };
  /** The one there is now, and on which side of the picture. */
  let above: { side: number; sky: ReturnType<typeof player.play> } | undefined;

  const { length, width } = arena.pitch;
  const far = -(width / 2 + BEHIND);
  const point = new Vector3();

  /** A spot in the sky of the whole pitch, whatever shape the screen is. */
  function inTheSky(side: number, out = between(SKY.inner, SKY.outer)): Vec3 {
    point.set(side * out, between(SKY.low, SKY.high), 0.5).unproject(home).sub(home.position);
    return point.multiplyScalar((far - home.position.z) / point.z).add(home.position).clone();
  }

  const calls = createCloseCallView({
    arena, player, camera, home, quality, random, calm: () => settings().calm, colourOf: (state, id) => colourOfPlayer(state, id),
  });
  object.add(calls.object);

  const colourOf = (id: string) => team(id).player.shirt;
  const colourOfPlayer = (state: MatchState, id: string | null) => {
    const who = state.players.find((each) => each.id === id);
    return who ? colourOf(who.team) : '#ffffff';
  };

  function slowDown(how: { speed: number; seconds: number; backSeconds: number }) {
    // One for a score, which is slower, is not cut short.
    if (slowFor > 0 && slow.speed < how.speed) return;
    slow = how;
    slowFor = how.seconds;
  }

  /** Now and then the fireworks draw something as well: her number, her team's animal, a star. Never the same twice running. */
  /** Close by, in front of whichever camera there is, and small: so it stays in the same place of the picture in every view. */
  function hangPicture(): void {
    if (!above?.sky.playing) return void (above = undefined);
    const { x, y, away, size } = cfg('excitement.skyPicture');
    const { object: sky } = above.sky;
    camera.updateMatrixWorld();
    point.set(above.side * x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    sky.position.copy(camera.position).addScaledVector(point, away);
    sky.quaternion.copy(camera.quaternion);
    sky.scale.setScalar((size * away * Math.tan(MathUtils.degToRad(camera.fov / 2))) / cfg('ending.effects.skyPicture.size'));
  }

  function pictureInTheSky(event: ScoreEvent, state: MatchState | undefined): void {
    const { chance, atMostEvery, pictures, after } = cfg('excitement.skyPicture');
    pictured.ago++;
    if (pictured.ago < atMostEvery || random() > chance || settings().effects === 0) return;
    const { badge } = team(event.team);
    const number = state && event.player ? numberOf?.(event.player) : undefined;
    const names = [...pictures, `badge-${badge}`, ...(number === undefined ? [] : [`number-${number}`])].filter((name) => name !== pictured.name);
    const picture = names[Math.floor(random() * names.length)];
    if (!picture) return;
    pictured = { name: picture, ago: 0 };
    waiting.push({ after, run: () => {
      // Away from the goal that everybody is looking at.
      above = { side: event.side === 'left' ? 1 : -1, sky: player.play('sky-picture', camera.position, { color: colourOf(event.team), strength: 1, picture }) };
      hangPicture();
      onFirework?.();
    } });
  }

  function celebrate(event: ScoreEvent, state?: MatchState) {
    const { streakSeconds, mostStreak, morePerStreak, fireworkEvery, fireworksFrom, fountainEvery, goal, hoop, longHoop } = cfg('effects.show');
    const { effects, calm } = settings();
    const some = (count: number) => Math.round(count * (calm ? effects / 2 : effects));
    const burst = event.type === 'goal' ? 'score-burst' : 'hoop-rings';
    const burstAt = event.type === 'goal' ? { x: event.at.x, y: 0, z: event.at.z } : event.at;
    if (!isOurs(event.team)) {
      // Small and soon over, or she would think that it was hers.
      sinceScore = Infinity;
      if (!calm) player.play(burst, burstAt, { color: colourOf(event.team), strength: cfg('effects.show.theirStrength') });
      return;
    }
    streak = sinceScore < streakSeconds ? Math.min(mostStreak, streak + 1) : 0;
    sinceScore = 0;
    if (!calm) slowDown(cfg('effects.slowMotion'));

    const plan = event.type === 'goal' ? goal : event.long ? longHoop : hoop;
    const { strength } = plan;
    const color = colourOf(event.team);
    const main = plan.gold ? GOLD : color;
    const end = event.side === 'left' ? -1 : 1;
    const { x, z } = event.at;
    // Every other firework is the scorer's colour, and these take turns in between.
    const colors = cfg('effects.partyColors');

    // A new score takes the place of fireworks still to come, so they never pile up.
    const fireworks = some(plan.fireworks + streak * morePerStreak);
    for (let i = 0; i < fireworks; i++) {
      waiting.push({
        after: fireworksFrom + i * fireworkEvery * between(0.85, 1.15),
        run() {
          player.play('firework', inTheSky(i % 2 ? -end : end), {
            color: i % 2 ? colors[(i >> 1) % colors.length] ?? main : main, strength: between(0.6, 1),
          });
          onFirework?.();
        },
      });
    }
    pictureInTheSky(event, state);
    // What bangs and sweeps about is for a picture that need not be calm, as in the party after a match.
    if (calm) {
      if (effects > 0) player.play('confetti-rain', { x: 0, y: 0, z: 0 }, { color: main, strength: cfg('effects.show.calmConfetti') });
      return;
    }

    // A goal bangs outwards along the ground; a hoop pours down out of the ring.
    player.play(burst, burstAt, { color, strength });
    player.play('floor-rings', { x, y: 0, z }, { color, strength });

    // One by the goal straight away, then the rest. In front of the goal it would hide whoever has just scored, and behind
    // it nobody would see it.
    const beside = 1 - width / 2;
    const cannons: Vec3[] = [
      { x: end * (length / 2 - 1), y: 0, z: beside },
      { x: -end * (length / 2 - 1), y: 0, z: beside },
      { x: (end * length) / 4, y: 0, z: -width / 2 },
      { x: (-end * length) / 4, y: 0, z: -width / 2 },
    ];
    cannons.slice(0, some(plan.cannons)).forEach((at, i) => {
      waiting.push({ after: i * CANNON_EVERY, run: () => player.play('goal-confetti', at, { color: main, strength }) });
    });

    // Along the far side, one after another, running away from where it went in.
    const fountains = some(plan.fountains);
    for (let i = 0; i < fountains; i++) {
      const at = { x: end * (length / 2 - 0.8 - (i * (length - 1.6)) / Math.max(1, plan.fountains - 1)), y: 0, z: -width / 2 - 0.2 };
      waiting.push({ after: 0.1 + i * fountainEvery, run: () => player.play('fountain', at, { color: i % 2 ? GOLD : main, strength }) });
    }

    if (plan.rain && effects > 0) {
      waiting.push({ after: 0.2, run: () => player.play('confetti-rain', { x: 0, y: 0, z: 0 }, { color: main, strength }) });
    }
    if (plan.beams && effects > 0) player.play('light-beams', { x: 0, y: 0, z: far }, { color: main, strength });
  }

  // Made and put away again. `viewport.prepare()` then gets the graphics card ready for all of it.
  for (const [id, many] of Object.entries(MADE)) {
    for (let i = 0; i < many; i++) player.play(id, { x: 0, y: 0, z: 0 }, { color: '#ffffff', strength: 0 });
  }
  player.stop();

  /** Of a ball by its number, or of a player by their id. */
  function trailOf(id: string | number): Trail {
    const known = trails.get(id);
    if (known) return known;
    const made = createTrail();
    behindBall(made.object);
    trails.set(id, made);
    object.add(made.object);
    return made;
  }
  for (const id of [0, 'flames 0', 'core 0']) trailOf(id);
  const rainbow = createRainbowTrail();
  object.add(rainbow.object);
  /** The ball it goes along with. */
  let rainbowOf: number | undefined;

  const strengthFor = (state: MatchState, id: string) => (isOurs(state.players.find((each) => each.id === id)?.team) ? 1 : cfg('effects.show.theirMoves'));
  /** One from a move's file or its look. A name that is not there yet is simply not seen. */
  function playNamed(names: readonly (string | null | undefined)[], at: Vec3, color: string, strength: number, way?: { x: number; z: number }) {
    for (const name of names) {
      if (!name || !Object.hasOwn(allEffects, name)) continue;
      const shown = player.play(name, at, { color, strength });
      if (way) shown.object.rotation.y = Math.atan2(-way.z, way.x);
    }
  }

  function beginMove({ move: id, player: who, at }: Extract<MatchEvent, { type: 'move' }>, state: MatchState) {
    const look = lookOf(id);
    const color = colourOfPlayer(state, who);
    const { calm } = settings();
    const start = moveOf(id)?.cues.start.effect;
    const strength = strengthFor(state, who);
    if (!(calm && isSuper(id))) playNamed([start], { ...at, y: start === 'dust-puff' ? 0.1 : 0 }, start === 'dust-puff' ? '#ffffff' : color, strength);
    if (look.mark === 'skid') calls.skid(who, color);
    if (!isSuper(id)) return;
    const theirs = state.players.find((each) => each.id === who)?.team;
    const { within, most } = cfg('effects.exclaim');
    const away = ({ position }: PlayerState) => Math.hypot(position.x - at.x, position.z - at.z);
    const staring = state.players.filter((each) => each.team !== theirs && away(each) < within).sort((one, two) => away(one) - away(two));
    for (const { id: seen, position } of staring.slice(0, most)) {
      signs.push({ who: seen, shown: player.play('exclaim', position, { color: '#ffffff', strength: 1, picture: EXCLAIMS[Math.floor(random() * EXCLAIMS.length)] ?? '!' }) });
    }
  }

  /** The ball has just been sent off by a move, from `at`. */
  function hitByMove(id: string, { player: who, ball, at }: { player: string; ball: number; at: Vec3 }, state: MatchState) {
    const look = lookOf(id);
    const { calm } = settings();
    const color = colourOfPlayer(state, who);
    const share = strengthFor(state, who);
    const strength = (look.strength ?? 1) * share;
    const v = state.balls.find((each) => each.id === ball)?.velocity ?? { x: 1, z: 0 };
    const here = { ...at, y: at.y + (look.floats ?? 0) };
    if (calm || !look.act) playNamed([moveOf(id)?.cues.act.effect], here, color, share);
    if (!calm) playNamed(look.act ?? [], here, isSuper(id) ? cfg('effects.superGold') : color, strength, v);
    if (!calm) playNamed(look.ground ?? [], { ...at, y: 0 }, color, strength);
    if (look.mark && look.mark !== 'skid') playNamed([look.mark], { ...at, y: 0 }, color, strength, v);
    if (look.ball) drawing.set(ball, look.ball);
  }

  /** Somebody winds up a move that slows the match down. Asked from the state for every picture, so that it can never stay slow. */
  function moveHold({ players }: MatchState): number {
    if (settings().calm) return 1;
    return Math.min(1, ...players.map(({ move }) => (move && move.through < 1 ? moveOf(move.id)?.slow ?? 1 : 1)));
  }

  const pointBetween = (from: Vec3, to: Vec3, share: number): Vec3 =>
    ({ x: MathUtils.lerp(from.x, to.x, share), y: MathUtils.lerp(from.y, to.y, share), z: MathUtils.lerp(from.z, to.z, share) });

  /** The flames behind a ball that was hit at the best moment: a hot middle in a wide tail. */
  function drawFlames(ball: BallState, at: Vec3, seconds: number) {
    const isComet = drawing.get(ball.id) === 'comet';
    const look = cfg(isComet ? 'effects.comet' : 'effects.burning');
    const wait = isComet ? burning.get(ball.id) ?? 0 : burning.get(ball.id);
    const burns = wait !== undefined && ball.held === 'free';
    if (!burns) burning.delete(ball.id);
    trailOf(`flames ${ball.id}`).draw(at, burns ? 1 : 0, look.color, camera, seconds, look);
    trailOf(`core ${ball.id}`).draw(at, burns ? 1 : 0, look.core, camera, seconds, { ...look, width: look.width / 2, hot: '#ffffff' });
    if (!burns) return;
    const sparks = wait <= 0 && !settings().calm && quality !== 'low';
    if (sparks) player.play('spark-hit', at, { color: look.color, strength: 0.25 });
    burning.set(ball.id, sparks ? look.sparkEverySeconds : wait - seconds);
  }

  /** A ball that was held too long coughs its way there. */
  function drawSmoke(ball: BallState, at: Vec3, seconds: number) {
    const wait = smoking.get(ball.id);
    if (wait === undefined) return;
    if (ball.held !== 'free') return void smoking.delete(ball.id);
    const { puffEverySeconds, strength, color } = cfg('effects.wild');
    const puffs = wait <= 0 && !settings().calm && quality !== 'low';
    if (puffs) player.play('dust-puff', at, { color, strength });
    smoking.set(ball.id, puffs ? puffEverySeconds : wait - seconds);
  }

  /** The light and the dust behind somebody who is running faster. */
  function drawRunner(before: PlayerState, now: PlayerState, share: number, seconds: number) {
    const { trail, trailUp, calm: whenCalm, low, dustEverySeconds, dustStrength } = cfg('effects.sprint');
    const { calm } = settings();
    const at = pointBetween(before.position, now.position, share);
    const brightness = trail.brightness * (calm ? whenCalm : 1) * (quality === 'low' ? low : 1);
    const { move } = now;
    const isQuick = now.quick > 0;
    const { lines = isQuick ? LINES.length : 0, ghosts = false } = move ? lookOf(move.id) : {};
    const party = cfg('effects.partyColors');
    const goes = move !== null && moveOf(move.id)?.trail === true;
    const color = move && isSuper(move.id) ? cfg('effects.superGold') : colourOf(now.team);
    trailOf(now.id).draw({ ...at, y: at.y + trailUp }, now.sprinting || goes ? 1 : 0, color, camera, seconds, { ...trail, brightness: ghosts && !calm ? brightness * cfg('effects.sprint.underGhosts') : brightness });
    LINES.forEach(({ up, side }, i) => {
      const on = i < lines && !calm;
      const known = trails.get(`${now.id} ${i}`);
      if (!on && !known?.object.visible) return;
      const [x, z] = [Math.cos(now.facing) * side, -Math.sin(now.facing) * side];
      trailOf(`${now.id} ${i}`).draw({ x: at.x + x, y: at.y + up, z: at.z + z }, on ? 1 : 0, isQuick ? party[i % party.length] ?? color : i % 2 ? '#ffffff' : color, camera, seconds, cfg(isQuick ? 'effects.surprises.present.lines' : 'effects.sprint.lines'));
    });

    const wait = (dust.get(now.id) ?? 0) - seconds;
    const kicksUp = (now.sprinting || lines > 0) && at.y < 0.05 && !calm && quality !== 'low';
    if (kicksUp && wait <= 0) player.play('dust-puff', { ...at, y: 0.08 }, { color: '#ffffff', strength: dustStrength });
    dust.set(now.id, kicksUp && wait <= 0 ? dustEverySeconds : Math.max(0, wait));
  }

  return {
    object,
    onEvent(event: MatchEvent, state: MatchState) {
      if (event.type === 'kick' && event.timing === 'perfect') burning.set(event.ball, 0);
      else if ('ball' in event && event.type !== 'bounce') burning.delete(event.ball);
      if ('ball' in event && event.type !== 'bounce') drawing.delete(event.ball);
      if (event.type === 'kick' && event.timing === 'wild') smoking.set(event.ball, 0);
      else if ('ball' in event && event.type !== 'bounce') smoking.delete(event.ball);
      const under = (id: string) => state.players.find((each) => each.id === id)?.position;
      switch (event.type) {
        case 'goal':
        case 'hoop':
          waiting = [];
          return celebrate(event, state);
        case 'move': {
          if (event.stage === 'start') return beginMove(event, state);
          const { stop = 0, land } = lookOf(event.move);
          if (stop && !settings().calm && strengthFor(state, event.player) === 1) stopped = stop;
          if (land) landing.set(event.player, event.move);
          return;
        }
        case 'trick': {
          const at = under(event.player);
          return at && playNamed([moveOf(event.move)?.cues.worked.effect], { ...at, y: 0 }, colourOfPlayer(state, event.player), 1);
        }
        case 'land': {
          const [id, at] = [landing.get(event.player), under(event.player)];
          landing.delete(event.player);
          if (id === undefined || !at) return;
          const { land = [], strength = 1 } = lookOf(id);
          return playNamed(settings().calm ? ['dust-puff'] : land, { ...at, y: land.includes('dust-puff') ? 0.1 : 0 }, isSuper(id) ? cfg('effects.superGold') : '#ffffff', strength);
        }
        case 'pass':
        case 'throw':
          return event.move === undefined ? undefined : hitByMove(event.move, event, state);
        case 'kick':
          if (event.move !== undefined) return hitByMove(event.move, event, state);
          return player.play('kick-burst', event.at, { color: colourOfPlayer(state, event.player), strength: event.strength });
        case 'wall':
        case 'post':
        case 'rim':
        case 'board': {
          if (event.strength < cfg('effects.hitsFrom')) return;
          const ball = state.balls.find(({ id }) => id === event.ball);
          return player.play('spark-hit', event.at, { color: colourOfPlayer(state, ball?.lastTouch ?? null), strength: event.strength });
        }
        case 'surprise':
          if (event.stage !== 'taken' || settings().calm) return;
          if (surpriseCalled(event.surprise)?.gives === 'speed' && event.at) player.play('goal-confetti', event.at, { color: colourOf(event.team), strength: 0 });
          // One without a place is for a whole team, and lights up the whole pitch.
          return event.at ? player.play('star-ring', event.at, { color: colourOf(event.team), strength: 1 }) : player.play('light-beams', { x: 0, y: 0, z: far }, { color: colourOf(event.team), strength: 1 });
        case 'save':
          // Her keeper stopping one is nearly as good as a goal.
          player.play('kick-burst', event.at, { color: colourOfPlayer(state, event.player), strength: 1 });
          return player.play('spark-hit', event.at, { color: colourOfPlayer(state, event.player), strength: 1 });
        case 'tackle':
          if (event.from) player.play('spark-hit', event.at, { color: colourOfPlayer(state, event.player), strength: 0.6 });
          return player.play('dust-puff', { ...event.at, y: 0.1 }, { color: '#ffffff', strength: event.from ? 1 : 0.4 });
        case 'stumble':
        case 'dive': {
          const at = under(event.player);
          if (at) player.play('dust-puff', { ...at, y: 0.1 }, { color: '#ffffff', strength: 0.7 });
          // Bowled over by a burning ball: they see stars.
          const isHit = at && event.type === 'stumble' && state.balls.some(({ id, position: { x, z } }) => burning.has(id) && Math.hypot(x - at.x, z - at.z) < SEES_STARS);
          if (isHit) player.play('pop-stars', { ...at, y: cfg('game.player.height') }, { color: GOLD, strength: 1 });
        }
      }
    },
    /** The picture is of another moment from now on: what was going off is gone. `isReplay` keeps the fireworks still to come for when it is over. */
    cut(isReplay: boolean) {
      player.stop();
      for (const known of [burning, smoking, drawing, landing]) known.clear();
      signs = [];
      stopped = 0;
      // Or a wind-up that she skipped would go on slowing the match down.
      hold = 1;
      if (isReplay) [kept, waiting] = [waiting, []];
      else [kept, waiting] = [[], [...kept, ...waiting]];
    },
    /** A close call that is worth showing. Only a great one slows the match down, and only if `mayWait` says that nobody minds. */
    closeCall(shown: CloseCallShown, state: MatchState, mayWait: boolean) {
      calls.show(shown, state);
      if (shown.size === 'great' && mayWait && !settings().calm) slowDown(cfg('excitement.slow'));
    },
    /** The shot that everybody was holding their breath for. */
    bigKick({ player: who, at, strength }: { player: string; at: Vec3; strength: number }, state: MatchState, plain: boolean) {
      if (settings().calm) return;
      player.play('dust-ring', { x: at.x, y: 0, z: at.z }, { color: colourOfPlayer(state, who), strength });
      if (!plain) player.play('star-ring', { x: at.x, y: 0, z: at.z }, { color: colourOfPlayer(state, who), strength });
    },
    /** From 0 to 1. The ball's trail follows it. */
    setExcitement(now: number) { excitement = now; },
    /** How fast the match should run: 1, or less for the moment after a score, and then gently back. */
    get pace() {
      const { speed, backSeconds } = slow;
      const scored = MathUtils.mapLinear(Math.min(slowFor, backSeconds), 0, backSeconds, 1, speed);
      return Math.min(scored, stopped > 0 ? cfg('effects.stopped.speed') : hold);
    },
    /** `seconds` of real time, so that the effects do not slow down with the match. 0 while paused. */
    draw(before: MatchState, now: MatchState, share: number, seconds: number) {
      sinceScore += seconds;
      const { intoSeconds, backSeconds } = cfg('effects.stopped');
      const wanted = moveHold(now);
      stopped = settings().calm ? 0 : Math.max(0, stopped - seconds);
      hold = wanted < hold ? Math.max(wanted, hold - seconds / intoSeconds) : Math.min(wanted, hold + seconds / backSeconds);
      slowFor = Math.max(0, slowFor - seconds);
      for (const each of waiting) each.after -= seconds;
      const due = waiting.filter(({ after }) => after <= 0);
      waiting = waiting.filter(({ after }) => after > 0);
      for (const { run } of due) run();
      player.update(seconds);
      calls.draw(before, now, share, seconds);
      hangPicture();
      signs = signs.filter(({ who, shown }) => {
        const i = now.players.findIndex(({ id }) => id === who);
        const is = now.players[i];
        if (!is || !shown.playing) return false;
        const at = pointBetween((before.players[i] ?? is).position, is.position, share);
        shown.object.position.set(at.x + 0.42, at.y + cfg('game.player.height') * 0.92, at.z);
        return true;
      });

      const plain = cfg('effects.trail');
      const { trailWider, trailLonger } = cfg('excitement.ball');
      const look = { ...plain, width: plain.width * (1 + trailWider * excitement), seconds: plain.seconds * (1 + trailLonger * excitement) };
      now.balls.forEach((ball, i) => {
        const { position, velocity, held, live, lastTouch } = ball;
        const speed = held === 'free' && live ? Math.hypot(velocity.x, velocity.y, velocity.z) : 0;
        const glow = MathUtils.smoothstep(speed, look.fromSpeed, look.fullSpeed);
        const at = pointBetween((before.balls[i] ?? ball).position, position, share);
        at.y += floatOf(before, now, ball, share);
        const draws = held === 'free' ? drawing.get(ball.id) : undefined;
        if (held !== 'free') drawing.delete(ball.id);
        if (draws === 'rainbow') rainbowOf = ball.id;
        if (rainbowOf === ball.id) rainbow.draw(at, draws === 'rainbow', camera, seconds);
        trailOf(ball.id).draw(at, burning.has(ball.id) || draws ? 0 : glow, colourOfPlayer(now, lastTouch), camera, seconds, look);
        drawFlames(ball, at, seconds);
        drawSmoke(ball, at, seconds);
      });
      now.players.forEach((each, i) => drawRunner(before.players[i] ?? each, each, share, seconds));
    },
    dispose() {
      calls.dispose();
      player.dispose();
      disposeAll(object);
      object.removeFromParent();
    },
  };
}
export type Show = ReturnType<typeof createShow>;
