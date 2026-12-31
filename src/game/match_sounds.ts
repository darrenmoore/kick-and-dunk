import { cfg } from '../content/config.ts';
import { move } from '../content/lookup.ts';
import type { Audio } from '../presentation/audio/audio.ts';
import { momentCalled } from '../simulation/moves/moments.ts';
import type { MatchEvent, MatchRules, MatchState, Vec3 } from '../simulation/types.ts';
import { countOf } from './countdown.ts';
import { createStadium } from './stadium.ts';

/**
 * What is heard for each thing that happens. Some sounds bring others along: see `also` in content/audio/.
 * `myTeam` is whose side the crowd is on, or both when two people play each other, `mine` whom persons play, which may be a list that changes, and there are no `rules` in practice. `panOf` says how far to
 * the left or right of the picture a place is.
 */
export function createMatchSounds(speakers: Pick<Audio, 'play' | 'setHurry'>, { myTeam, mine, rules, panOf }: {
  myTeam: string | readonly string[]; mine?: string | readonly string[]; rules?: MatchRules; panOf?(at: Vec3): number;
}) {
  const isOurs = (team: string | undefined) => team !== undefined && [myTeam].flat().includes(team);
  const isHers = (player: string) => mine !== undefined && [mine].flat().includes(player);
  /** Of what is going on now. None for what is for everybody, such as a score or a whistle. */
  let pan: number | undefined;
  const audio: typeof speakers = {
    play: (id, options) => speakers.play(id, pan === undefined ? options : { ...options, pan }),
    setHurry: speakers.setHurry,
  };
  function placeOf(event: MatchEvent, { players }: MatchState): Vec3 | undefined {
    if (event.type === 'goal' || event.type === 'hoop' || event.type === 'ball-in') return undefined;
    if ('at' in event) return event.at;
    return 'player' in event ? players.find(({ id }) => id === event.player)?.position : undefined;
  }
  // Not in practice, where the coach does the talking. It is all round, so it has no `pan`.
  const stadium = rules && createStadium((id) => speakers.play(id), isOurs);
  let hurrying = false;
  let counted: number | undefined;
  /** The step in which a move last hit the ball. */
  let struck = -Infinity;
  /** The step of her last whoosh. */
  let rushed = -Infinity;

  const teamOf = ({ players }: MatchState, player: string) => players.find(({ id }) => id === player)?.team;
  /** What a move sounds like, from its file. Ours are shouted about, those of the others are softer. Only a super is as loud for everybody. */
  function hearMove({ stage, move: id, player }: MatchEvent & { type: 'move' }, state: MatchState): void {
    const { cues, moment } = move(id);
    if (stage === 'act') struck = state.tick;
    const { sound } = cues[stage];
    if (!sound) return;
    const isLoud = isOurs(teamOf(state, player));
    const strength = isHers(player) || momentCalled(moment)?.super ? 1 : cfg('hud.sounds.moveOfOthers');
    audio.play(sound, isLoud ? { strength } : { strength, alone: true });
  }

  return {
    onEvent(event: MatchEvent, state: MatchState): void {
      const place = placeOf(event, state);
      pan = place && panOf?.(place);
      stadium?.onEvent(event, state.tick);
      switch (event.type) {
        case 'kick':
          if (event.move) return;
          // Only hers: it says that she did it right.
          if (event.timing === 'perfect' && isHers(event.player)) audio.play('perfect');
          return audio.play('kick', { strength: event.timing ? 1 : event.strength });
        case 'pass':
        case 'throw':
          if (event.timing === 'perfect' && isHers(event.player)) audio.play('perfect');
          // A move has its own sounds.
          if (event.move) return;
          return audio.play('pass', { strength: event.strength });
        case 'bounce':
        case 'wall':
          return audio.play(event.type, { strength: event.strength });
        case 'post':
        case 'rim':
          return audio.play('rim', { strength: event.strength });
        case 'board':
          return audio.play('wall', { strength: event.strength });
        case 'catch':
          // What a keeper holds has a save's own sounds.
          return state.players.find(({ id }) => id === event.player)?.role === 'player' ? audio.play('catch') : audio.play('bounce', { strength: 0 });
        case 'touch':
        case 'control':
          // Quiet, because she hears one every time she reaches the ball.
          return audio.play('bounce', { strength: 0 });
        case 'flick':
        case 'jump':
        case 'stumble':
          return audio.play(event.type);
        case 'sprint':
          // Only hers: the others would tell her nothing, and it would never stop. Nor would it if she taps the button.
          if (!isHers(event.player) || Math.abs(state.tick - rushed) < cfg('effects.sprint.quietSeconds') * cfg('game.simulation.stepsPerSecond')) return;
          rushed = state.tick;
          return audio.play('dodge', { strength: cfg('effects.sprint.loudness') });
        case 'element':
        case 'dive':
          return audio.play('dodge');
        case 'tackle':
          // A miss is only the swish of a boot.
          return event.from ? audio.play('tackle') : audio.play('dodge', { strength: 0.2 });
        case 'fooled':
          return audio.play('stumble');
        case 'save':
          audio.play('tackle');
          return audio.play(isOurs(teamOf(state, event.player)) ? 'crowd-cheer' : 'crowd-oooh');
        case 'goal':
        case 'hoop':
          // A dunk has slammed it in just now, and the net would only make that smaller.
          if (event.type === 'goal' || state.tick - struck > cfg('hud.sounds.netAfterSeconds') * cfg('game.simulation.stepsPerSecond')) audio.play(event.type === 'goal' ? 'goal-net' : 'swish');
          // The fanfare and the cheers are for her own team.
          return audio.play(isOurs(event.team) ? event.type : 'crowd-aww');
        case 'move':
          return hearMove(event, state);
        case 'trick':
          // Higher with every other move in a row. The other team's would only be a riddle.
          if (!isOurs(event.team)) return;
          audio.play('combo', { step: event.count - 1 });
          const { sound } = move(event.move).cues.worked;
          if (sound) audio.play(sound);
          return;
        case 'surprise':
          // One that nobody took goes away without a sound.
          return event.stage === 'gone' ? undefined : audio.play(cfg('surprises.sounds')[event.stage]);
        case 'hype-full':
          return isOurs(event.team) ? audio.play('hype-full') : undefined;
        case 'knock':
          return audio.play('header', { strength: cfg('hud.sounds.moveOfOthers') });
        case 'near-miss':
          return audio.play('crowd-oooh');
        case 'whistle':
          audio.play(event.why === 'full-time' ? 'final-whistle' : 'whistle');
          if (event.why === 'kick-off' && counted !== undefined) {
            audio.play('countdown-go');
            stadium?.say('say-kick-off', state.tick);
          }
          counted = undefined;
          return;
        case 'over':
          // The fanfare waits for the ending. A draw is something to cheer too.
          return audio.play(event.winner === null || isOurs(event.winner) ? 'crowd-cheer' : 'crowd-oooh');
        case 'ball-in':
          // A match has a whistle of its own.
          if (!rules) audio.play('whistle');
          return;
        case 'switch':
          // Not when everybody goes back to their own player for a kick-off.
          return state.clock?.phase === 'kick-off' ? undefined : audio.play('dodge', { strength: cfg('hud.sounds.changePlayer') });
        case 'net':
        case 'land':
          // The net is heard with the goal, and a landing is too small to notice.
      }
    },
    /** Call it for every picture: the numbers before kick-off are beeped, and the music hurries through the last seconds. */
    update({ clock }: MatchState): void {
      pan = undefined;
      const count = clock ? countOf(clock) : undefined;
      if (count !== undefined && count !== counted) {
        counted = count;
        audio.play('countdown');
      }
      const hurry = clock !== null && rules !== undefined && rules.secondsPerHalf > 0 && clock.phase !== 'over'
        && (clock.golden || (clock.half === rules.halves && clock.seconds <= cfg('audio.hurryFromSeconds')));
      if (hurry !== hurrying) audio.setHurry(hurry);
      hurrying = hurry;
    },
    stop(): void {
      if (hurrying) audio.setHurry(false);
      hurrying = false;
    },
  };
}
