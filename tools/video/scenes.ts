// What to look for: each scene is a small story in one shot, which matches to look in, and how well one tells it. More is better.
/** Something that happened in a match. `has` is ours: the ball is now with `player`, or with nobody. */
export interface Happened { type: string; tick: number; x: number; player?: string | null; from?: string | null; team?: string | null; role?: string; move?: string; points?: number; stage?: string; surprise?: string }
/** `then` is where a second clip of the same match begins. */
export interface Found { score: number; from: number; then?: number; to: number; story: string }
interface Scene {
  /** The address of the match, without its seed. */
  match: string;
  /** How much of it to play. */
  seconds: number;
  /** She waits for the golden hoops: see showman.ts. */
  forGold?: boolean;
  judge(log: readonly Happened[], who: { me: string; other: string | undefined }): Found | undefined;
}

const isScore = ({ type }: Happened) => type === 'goal' || type === 'hoop';
const tell = (log: readonly Happened[], from: number, to: number) => log
  .filter((e) => e.tick >= from && e.tick <= to && !['bounce', 'touch', 'net', 'land', 'control', 'catch', 'element', 'sprint', 'stumble', 'jump', 'dive', 'move'].includes(e.type) && !(e.type === 'has' && !e.player) && true)
  .map((e) => `${((e.tick - from) / 60).toFixed(1)} ${e.type}${e.player ? ` ${e.player}` : ''}${e.from ? ` from ${e.from}` : ''}${e.move ? ` (${e.move})` : ''}${e.surprise ? ` ${e.surprise} ${e.stage}` : ''}`).join(', ');

export const scenes: Record<string, Scene> = {
  /** From the kick-off: a pass, she loses it, wins it back, the keeper saves, and the second one goes in. */
  opening: {
    match: 'arena=street-court&against=red&match=first-to-five&difficulty=hard&surprises=none', seconds: 15,
    judge(log, { me }) {
      const goal = log.find(isScore);
      if (!goal || goal.player !== me || goal.type !== 'goal' || goal.move === 'rocket-kick') return undefined;
      // The countdown comes first.
      const from = (log.find(({ type }) => type === 'whistle')?.tick ?? 200) - 20;
      const seconds = (goal.tick - from) / 60;
      if (seconds < 5.5 || seconds > 11) return undefined;
      const before = log.filter(({ tick }) => tick < goal.tick && tick > from);
      const had = before.findIndex((e) => e.type === 'has' && e.player === me);
      const lost = before.findIndex((e, i) => i > had && e.type === 'has' && e.role === 'player' && e.team !== 'blue');
      if (had < 0 || lost < 0) return undefined;
      const after = before.slice(lost);
      const back = after.findIndex((e) => e.type === 'has' && e.player === me);
      const saves = before.filter((e, i) => e.type === 'save' && i > lost + back && e.x > 5);
      if (back < 0 || !saves.length) return undefined;
      const tackled = before.some((e) => e.type === 'tackle' && e.from === me);
      const wins = after.some((e) => e.type === 'tackle' && e.player === me && e.from);
      const passes = before.filter((e) => e.type === 'pass').length;
      const nice = new Set(before.filter((e) => e.type === 'trick' && e.player === me).map(({ move }) => move)).size;
      const score = (tackled ? 3 : 0) + (wins ? 3 : 0) + Math.min(2, passes) + Math.min(3, nice) - (saves.length > 2 ? 2 : 0) - Math.abs(seconds - 8) * 0.7;
      return { score, from, to: goal.tick, story: tell(log, from, goal.tick) };
    },
  },
  /** The keeper throws it out, a friend catches it and lobs it up at the hoop, and she slams it in. */
  dunk: {
    match: 'arena=sunset-city&against=sunset&match=first-to-five&difficulty=medium&surprises=none', seconds: 30,
    judge(log, { me }) {
      let best: Found | undefined;
      for (const slam of log.filter((e) => e.type === 'hoop' && e.player === me && e.move === 'alley-dunk')) {
        const from = slam.tick - 60 * 3.6;
        const before = log.filter(({ tick }) => tick < slam.tick && tick > from);
        if (from < 0 || before.some(isScore) || before.some(({ type }) => type === 'whistle')) continue;
        const holders = before.filter((e) => e.type === 'has' && e.player);
        const score = 5 + (holders.some(({ role }) => role === 'keeper') ? 3 : 0) + (holders.every(({ team }) => team === 'blue') ? 3 : 0)
          + Math.min(4, (slam.x - Math.min(...before.map(({ x }) => x))) / 3);
        if (!best || score > best.score) best = { score, from, to: slam.tick, story: tell(log, from, slam.tick) };
      }
      return best;
    },
  },
  /** One of two people is nearly there, the other one slides in, takes it, and scores at the other end. */
  duel: {
    match: 'arena=skyline-court&against=usa&match=quick&two=against&surprises=none', seconds: 60,
    judge(log, { me, other }) {
      let best: Found | undefined;
      for (const steal of log.filter((e) => e.type === 'tackle' && e.player === other && e.from === me && e.x > 2)) {
        const score = log.find((e) => isScore(e) && e.tick > steal.tick);
        if (!score || score.player !== other || score.tick - steal.tick > 60 * 5) continue;
        const from = Math.max(0, steal.tick - 80);
        const between = log.filter(({ tick }) => tick > steal.tick && tick < score.tick);
        if (log.some((e) => e.tick > from - 60 && e.tick < steal.tick && (isScore(e) || e.type === 'whistle'))) continue;
        const back = between.some((e) => e.type === 'has' && e.player === me);
        const slides = log.some((e) => e.tick > from && e.tick <= steal.tick && e.player === other && e.move === 'sliding-tackle');
        const good = (slides ? 5 : 0) - (back ? 4 : 0) + steal.x / 3 - Math.abs(score.tick - steal.tick - 170) / 60 + (score.move ? 1 : 0);
        if (!best || good > best.score) best = { score: good, from, to: score.tick, story: tell(log, from, score.tick) };
      }
      return best;
    },
  },
  /** The hoops turn to gold, she throws it in and has a full bar, and then she uses it: `from` is for the hoop, and `then` for the Mega Dunk. */
  golden: {
    match: 'arena=river-lanterns&against=thailand&match=quick&difficulty=easy', seconds: 80, forGold: true,
    judge(log, { me }) {
      let best: Found | undefined;
      for (const hoop of log.filter((e) => e.type === 'hoop' && e.player === me && e.move !== 'mega-dunk')) {
        const here = log.filter((e) => e.type === 'surprise' && e.surprise === 'golden-hoops' && e.stage === 'here' && e.tick < hoop.tick).at(-1);
        const taken = log.find((e) => e.type === 'surprise' && e.stage === 'taken' && Math.abs(e.tick - hoop.tick) < 5);
        if (!here || !taken || hoop.tick - here.tick > 60 * 7) continue;
        const slam = log.find((e) => e.type === 'hoop' && e.player === me && e.move === 'mega-dunk' && e.tick > hoop.tick);
        const wound = slam && log.filter((e) => e.tick < slam.tick && e.type === 'move' && e.move === 'mega-dunk').at(-1);
        if (!slam || !wound || log.some((e) => isScore(e) && e.tick > hoop.tick && e.tick < slam.tick)) continue;
        const from = here.tick - 40;
        const seconds = (hoop.tick - here.tick) / 60;
        const lost = log.filter((e) => e.tick > here.tick && e.tick < hoop.tick && e.type === 'has' && e.player && e.team !== 'blue').length;
        const good = 10 - Math.abs(seconds - 4) * 1.5 - lost * 0.5 + (hoop.move ? 1 : 0) - (slam.tick - hoop.tick) / 60 / 10;
        if (!best || good > best.score) best = { score: good, from, then: wound.tick - 60, to: slam.tick, story: `${seconds.toFixed(1)} s to the hoop, Mega Dunk ${((slam.tick - hoop.tick) / 60).toFixed(0)} s later: ${tell(log, from, slam.tick)}` };
      }
      return best;
    },
  },
  /** A star lands, she runs to it and has a full bar, and then she uses it. */
  star: {
    match: 'arena=river-lanterns&against=thailand&match=quick&difficulty=medium', seconds: 120,
    judge(log, { me }) {
      let best: Found | undefined;
      for (const taken of log.filter((e) => e.type === 'surprise' && e.surprise === 'star' && e.stage === 'taken' && e.player === me)) {
        const slam = log.find((e) => isScore(e) && e.tick > taken.tick);
        const wound = log.filter((e) => e.type === 'move' && e.move === 'mega-dunk' && e.player === me && e.tick > taken.tick).at(0);
        const here = log.filter((e) => e.type === 'surprise' && e.stage === 'here' && e.tick < taken.tick).at(-1);
        if (!slam || !wound || !here || slam.player !== me || slam.move !== 'mega-dunk') continue;
        const [waits, after] = [(taken.tick - here.tick) / 60, (slam.tick - taken.tick) / 60];
        if (waits > 6) continue;
        const from = here.tick - 60;
        const good = 10 - Math.abs(waits - 2.5) - after / 3;
        if (!best || good > best.score) best = { score: good, from, then: wound.tick - 60, to: slam.tick, story: `${waits.toFixed(1)} s to the star, Mega Dunk ${after.toFixed(0)} s later: ${tell(log, from, slam.tick)}` };
      }
      return best;
    },
  },
};
for (const [id, arena, against] of [['thailand', 'river-lanterns', 'thailand'], ['japan', 'blossom-hill', 'japan'], ['usa', 'skyline-court', 'usa'], ['brazil', 'carnival-bay', 'brazil']] as const) {
  /** Seen from far away: a lively bit of play all over the pitch, and nobody scores. */
  scenes[id] = {
    match: `arena=${arena}&against=${against}&match=four-a-side&difficulty=medium&surprises=none`, seconds: 20,
    judge(log) {
      let best: Found | undefined;
      for (let from = 180; from < 60 * 14; from += 30) {
        const to = from + 60 * 3.5;
        const some = log.filter(({ tick }) => tick >= from && tick < to);
        if (log.some((e) => (isScore(e) || e.type === 'whistle') && e.tick > from - 200 && e.tick < to + 60)) continue;
        const xs = some.map(({ x }) => x);
        const good = Math.min(4, some.filter(({ type }) => type === 'pass').length) + (Math.max(...xs) - Math.min(...xs)) / 3;
        if (some.length && (!best || good > best.score)) best = { score: good, from, to, story: tell(log, from, to) };
      }
      return best;
    },
  };
}
