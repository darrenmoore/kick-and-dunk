// Plays many whole matches without a screen and prints what they were like. Started with tsx, which can read TypeScript:
//   npx tsx scripts/matches.mjs [how many] [easy|medium|hard|all] [--style=japan|quick|all] [--as=clumsy|masher|owner|green] [--bots] [--side=2]
//     [--arena=sunset-city] [--size=big] [--seed=1000] [--set=ai.herKeeper=medium] [--assist=0.4] [--sharper=0.3] [--help] [--no-moves] [--no-surprises] [--knows] [--likes=dodge]
// --style=quick is what a quick match is like: one of its styles each time, by luck. Without a style they do what their level says.
// Blue has a script that plays like a clumsy eight-year-old. --as=masher is the same child who only mashes shoot. --as=owner plays like the owner, --as=green too, but he goes for the green
// stripe. With --bots the computer plays both sides. Quiet help is off unless --assist or --help is there: --help lets it change during the
// match as in the game, --assist says how much there is at the start, and without --help it stays that much.
// Everybody has all moves and there are surprises, as in the game. With --no-moves nobody has any, and with --no-surprises there are none. With --knows whoever plays in blue looks at the hints and now and then
// does the move that a button would give, as a child does who has learnt them. --likes= is what the first red player likes best. --set= tries another
// number for a setting, without changing its file, and can be there more than once.
import { readFileSync } from 'node:fs';
import { parseArena } from '../src/content/arena.ts';
import { cfg, setCfg } from '../src/content/config.ts';
import { isStyle, levelIds, styleIds } from '../src/simulation/ai/numbers.ts';
import { arenaOfSize } from '../src/presentation/arena/size.ts';
import { quickStyle } from '../src/game/assist/between.ts';
import { createHands, handsWords } from '../tests/simulation/hands.ts';
import { personIn, playMatch, setUp, withoutMoves } from '../tests/simulation/bots.ts';

const words = process.argv.slice(2).filter((word) => !word.startsWith('--'));
const option = (name, usual) => process.argv.find((word) => word.startsWith(`--${name}=`))?.split('=')[1] ?? usual;
const has = (name) => process.argv.includes(`--${name}`);
for (const word of process.argv.filter((each) => each.startsWith('--set='))) {
  const [path, value] = word.slice(6).split('=');
  // Fails for a path that is not there.
  setCfg(path, typeof cfg(path) === 'number' ? Number(value) : value);
}
const count = Number(words[0] ?? 100);
const levels = !words[1] || words[1] === 'all' ? levelIds() : [words[1]];
const style = option('style');
const styles = style === 'all' ? [undefined, ...styleIds()] : [style];
if (style && style !== 'all' && style !== 'quick' && !isStyle(style)) throw new Error(`There is no style "${style}". There are ${styleIds().join(', ')}`);
const who = has('bots') ? null : { clumsy: 'clumsy', masher: 'masher', owner: 'owner', green: 'owner in the green' }[option('as', 'clumsy')];
const knows = has('knows');
if (who === undefined) throw new Error('--as= wants clumsy, masher, owner or green');
const side = Number(option('side', 2));
// Another seed is other luck, so that many matches can be split over several short runs.
const seed = Number(option('seed', 1000));
const arena = arenaOfSize(parseArena(JSON.parse(readFileSync(`content/arenas/${option('arena', cfg('arenas.default'))}.json`, 'utf8'))), option('size'));
const perSecond = cfg('game.simulation.stepsPerSecond');
/** Metres. A shot at the goal from further away than this is a long one. A hoop from far has a distance of its own. */
const LONG_KICK = 7;
/** Seconds. A move that can be done again so soon is still the same chance. */
const SAME_CHANCE = 0.5;

/** Counts how often what the blue keeper sends out gets to the first blue player. */
function watchKeeper(setup, sent) {
  const players = Object.fromEntries(setup.players.map((player) => [player.id, player]));
  let onItsWay = false;
  return (events) => {
    for (const { type, player: id } of events) {
      const player = players[id];
      if (['throw', 'pass', 'kick'].includes(type) && player?.team === 'blue' && player.role === 'keeper') {
        sent.all++;
        onItsWay = true;
      } else if (onItsWay && (type === 'control' || type === 'catch')) {
        if (id === personIn(setup)) sent.toHer++;
        onItsWay = false;
      } else if (['goal', 'hoop', 'whistle'].includes(type)) onItsWay = false;
    }
  };
}

/** What the first red player who is not a keeper is like to play against. */
function watchStyle(setup, seen) {
  const it = setup.players.find(({ team, role }) => team === 'red' && role === 'player')?.id;
  const goal = -arena.pitch.length / 2;
  let had = false;
  return ({ players, balls: [ball], clock }, events) => {
    const me = players.find(({ id }) => id === it);
    if (!me || !ball || clock?.phase !== 'play') return;
    const add = (what, more = 1) => void (seen[what] = (seen[what] ?? 0) + more);
    const has = ball.holder === it;
    if (has) {
      if (!had) add('attacks');
      add('with it', 1 / perSecond);
      add('swerves', Math.abs(me.velocity.z) / perSecond);
    } else if (ball.holder !== null && players.find(({ id }) => id === ball.holder)?.team === 'blue') {
      add('theirs', 1);
      add('from the ball', Math.hypot(me.position.x - ball.position.x, me.position.z - ball.position.z));
      add('up the pitch', -me.position.x);
    }
    had = has;
    if (me.sprinting) add('rushing', 1 / perSecond);
    for (const event of events) {
      if (event.player !== it) continue;
      const out = 'at' in event ? Math.hypot(event.at.x - goal, event.at.z) : 0;
      if (event.type === 'pass') add('passes');
      if (event.type === 'flick') add('flicks');
      if (event.type === 'throw') add('throws at the hoop');
      if (event.type === 'throw' && out > cfg('game.aim.longHoopDistance')) add('long throws');
      if (event.type === 'kick') add('shots');
      if (event.type === 'kick' && out > LONG_KICK) add('long shots');
      if (event.type === 'tackle') add(event.from ? 'tackles won' : 'tackles missed');
    }
  };
}

/** How the shots of the person in blue end, by how they were let go. */
function watchShots(her, shots) {
  let last;
  return (events) => {
    for (const event of events) {
      if (event.type === 'kick' && event.player === her) {
        const share = (event.strength * cfg('game.ball.shotSpeedMax') - cfg('game.ball.shotSpeedMin')) / (cfg('game.ball.shotSpeedMax') - cfg('game.ball.shotSpeedMin'));
        last = event.move ? 'move' : event.timing ?? (share < 0.2 ? 'tap' : 'charged');
      } else if (event.type === 'throw' && event.player === her) last = event.move ? 'move' : 'throw';
      else if ((event.type === 'goal' || event.type === 'hoop') && last && event.player === her) {
        shots[last].in++;
        last = undefined;
        continue;
      } else continue;
      shots[last] ??= { all: 0, in: 0 };
      shots[last].all++;
    }
  };
}

/** For each team, how often each move could have been done, was done, and went in. The person in blue is apart from the rest of blue. */
function watchMoves(setup, her, tallies) {
  const whose = Object.fromEntries(setup.players.map(({ id, team }) => [id, id === her ? 'she' : team]));
  const could = {};
  const add = (id, move, what) => {
    const tally = ((tallies[whose[id]] ??= {})[move] ??= { could: 0, did: 0, worked: 0, sent: 0, in: 0 });
    tally[what]++;
  };
  return ({ tick, players, clock }, events) => {
    if (clock?.phase === 'play') {
      for (const { id, can } of players) {
        for (const move of Object.values(can)) {
          if (tick - ((could[id] ??= {})[move] ?? -Infinity) > SAME_CHANCE * perSecond) add(id, move, 'could');
          could[id][move] = tick;
        }
      }
    }
    for (const event of events) {
      if (event.type === 'move' && event.stage === 'start') add(event.player, event.move, 'did');
      if (event.move && (event.type === 'kick' || event.type === 'throw')) add(event.player, event.move, 'sent');
      if (event.move && (event.type === 'goal' || event.type === 'hoop') && whose[event.player] !== undefined) add(event.player, event.move, 'in');
      if (event.type === 'trick') add(event.player, event.move, 'worked');
      if (event.type === 'hype-full') tallies.full[event.team] = (tallies.full[event.team] ?? 0) + 1;
      if (event.type === 'knock') tallies.knocks++;
    }
  };
}

const average = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
const each = (tallies, team, what) => average(tallies.map(({ counts }) => counts[team]?.[what] ?? 0)).toFixed(1);

for (const level of levels) for (const laid of styles) {
  const started = performance.now();
  const sent = { all: 0, toHer: 0 };
  const seen = {};
  const shots = {};
  const help = { ends: 0, sharper: 0 };
  const done = { full: {}, knocks: 0 };
  const held = [];
  const came = { here: {}, taken: {}, none: 0 };
  /** As in the game: never the same one twice running. */
  let lastOnes = [];
  const tallies = Array.from({ length: count }, (_, i) => {
    const all = { ...setUp(arena, seed + i * 31, side), ...(has('no-surprises') ? {} : { surprises: { last: lastOnes } }) };
    lastOnes = [];
    const setup = has('no-moves') ? withoutMoves(all) : option('likes') ? { ...all, favourites: { 'red-1': option('likes') } } : all;
    const [keeper, itsStyle] = [watchKeeper(setup, sent), watchStyle(setup, seen)];
    const her = personIn(setup);
    const hers = watchShots(her, shots);
    const theirMoves = watchMoves(setup, who ? her : undefined, done);
    const wanted = has('help') || option('assist') !== undefined || option('sharper') !== undefined;
    const assist = who && wanted ? { help: { [her]: Number(option('assist', 0)) }, sharper: Number(option('sharper', 0)), fixed: !has('help') } : undefined;
    let last;
    const hands = createHands(setup);
    held.push(hands.tally);
    const tally = playMatch(setup, { difficulty: level, style: laid === 'quick' ? quickStyle(setup.seed) : laid, assist, knows }, who, (state, events) => {
      keeper(events);
      hers(events);
      theirMoves(state, events);
      itsStyle(state, events);
      for (const event of events) {
        if (event.type !== 'surprise') continue;
        if (event.stage === 'here') {
          lastOnes.push(event.surprise);
          came.here[event.surprise] = (came.here[event.surprise] ?? 0) + 1;
        } else if (event.stage === 'taken') {
          const by = `${event.surprise} ${event.team}`;
          came.taken[by] = (came.taken[by] ?? 0) + 1;
        }
      }
      hands.step(state, events, 1 / perSecond);
      last = state;
    });
    if (!lastOnes.length) came.none++;
    help.ends += last.help[her] ?? 0;
    help.sharper += last.sharper;
    return tally;
  });
  const took = (performance.now() - started) / 1000;
  const wins = (team) => tallies.filter(({ winner }) => winner === team).length;
  console.log(`\n${level}${laid ? `, ${laid}` : ''}: ${count} matches in ${took.toFixed(1)} s, ${side} a side, ${who ? { clumsy: 'a clumsy child', masher: 'a child who mashes shoot' }[who] ?? `the ${who}` : 'the computer'} in blue${knows ? ' who knows the moves' : ''}, ${has('no-moves') ? 'without' : 'with'} moves`);
  console.log(`  won: blue ${wins('blue')}, red ${wins('red')}. Golden goal in ${tallies.filter(({ golden }) => golden).length}`);
  const scores = tallies.map(({ counts }) => ['blue', 'red'].reduce((sum, team) => sum + (counts[team]?.goal ?? 0) + (counts[team]?.hoop ?? 0), 0));
  console.log(`  points, blue to red: ${tallies.slice(0, 12).map(({ score }) => `${score.blue}-${score.red}`).join(' ')}`);
  console.log(`  scores in a match: ${average(scores).toFixed(1)} (${Math.min(...scores)} to ${Math.max(...scores)})`);
  console.log(`  longest match ${Math.max(...tallies.map(({ seconds }) => seconds)).toFixed(0)} s, longest nobody touched the ball ${Math.max(...tallies.map(({ untouched }) => untouched)).toFixed(1)} s`);
  console.log(`  the blue keeper's ball got to the first blue player ${Math.round((100 * sent.toHer) / sent.all)}% of the time`);
  console.log(`  ${handsWords(held)}`);
  if (!has('no-surprises')) console.log(`  surprises: ${Object.entries(came.here).map(([id, many]) => `${id} ${many}`).join(', ')}, none in ${came.none} matches. Who had them: ${Object.entries(came.taken).map(([by, many]) => `${by} ${many}`).join(', ')}`);
  if (has('help')) console.log(`  quiet help at the end ${(help.ends / count).toFixed(2)}, and the others sharper by ${(help.sharper / count).toFixed(2)}`);
  for (const team of ['blue', 'red']) {
    const line = ['goal', 'hoop', 'kick', 'throw', 'pass', 'save', 'dive', 'tackled', 'missed tackle', 'stumble', 'catch'].map((what) => `${what} ${each(tallies, team, what)}`);
    console.log(`  ${team}: points ${average(tallies.map(({ score }) => score[team])).toFixed(1)}, ball ${average(tallies.map(({ possession }) => possession[team] ?? 0)).toFixed(0)} s, ${line.join(', ')}`);
  }
  if (who) console.log(`  hers, how many a match and how many go in: ${Object.entries(shots).map(([how, { all, in: went }]) => `${how} ${(all / count).toFixed(1)} and ${Math.round((100 * went) / all)}%`).join(', ')}`);
  const many = (what) => ((seen[what] ?? 0) / count).toFixed(1);
  const metres = (what) => ((seen[what] ?? 0) / Math.max(1, seen.theirs ?? 0)).toFixed(1);
  console.log(`  the first red player: ${['passes', 'flicks', 'throws at the hoop', 'long throws', 'shots', 'long shots', 'tackles won', 'tackles missed'].map((what) => `${what} ${many(what)}`).join(', ')}`);
  console.log(`    ${metres('from the ball')} m from the ball when it is blue's and ${metres('up the pitch')} m past the middle, ${((seen['with it'] ?? 0) / Math.max(1, seen.attacks ?? 0)).toFixed(1)} s with it each time, ${((seen.swerves ?? 0) / Math.max(1, seen['with it'] ?? 0)).toFixed(1)} m/s sideways, rushes ${many('rushing')} s`);
  if (!has('no-moves')) {
    console.log(`  Hype got full in a match: blue ${((done.full.blue ?? 0) / count).toFixed(1)}, red ${((done.full.red ?? 0) / count).toFixed(1)}. Ran into a high ball ${(done.knocks / count).toFixed(1)} times`);
    for (const whose of ['she', 'blue', 'red']) {
      const rows = cfg('tricks.usual').flatMap((move) => {
        const tally = done[whose]?.[move];
        return tally ? [`${move} ${(tally.could / count).toFixed(1)}/${(tally.did / count).toFixed(1)}${tally.did ? ` ${Math.round((100 * (tally.sent ? tally.in : tally.worked)) / tally.did)}%` : ''}`] : [];
      });
      if (rows.length) console.log(`  moves of ${whose}, could/did a match, and how many went in or worked: ${rows.join(', ')}`);
    }
  }
  const problems = tallies.flatMap(({ problems }, i) => problems.map((problem) => `match ${i}: ${problem}`));
  console.log(problems.length ? `  PROBLEMS: ${problems.length}\n    ${problems.slice(0, 5).join('\n    ')}` : '  no problems');
}
