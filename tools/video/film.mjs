// What the trailer is: which clip when, the words over it, and the music. Everything is counted in bars of the music, so that each cut is on the beat.
// The script is docs/marketing/scripts/2026-12-31-trailer-3.md. Change that first.
/**
 * `begins` is the bar of the film in which the tune starts, from its own beginning: before that there is only the game. Until bar `opens` it is soft and
 * muffled, as if it came from another room, and then it is there.
 */
export const music = { file: 'assets/audio/music-funky-house.ogg', beatsPerMinute: 128, begins: 1.5, opens: 5.5, soft: 0.35, volume: 0.85 };
export const BAR = 240 / music.beatsPerMinute;

/** `from` is in seconds of the clip, `bars` is how long it is on the screen, and `volume` how loud its own sounds are. */
export const cuts = [
  { clip: 'opening', from: 0, bars: 5.5, volume: 0.8 },
  { clip: 'title', from: 0.32, bars: 1, volume: 0.5 },
  { clip: 'dunk', from: 0, bars: 2.5, volume: 0.8 },
  { clip: 'team', from: 0, bars: 3, volume: 0.4 },
  // The plane comes down, and there it is.
  ...['brazil', 'usa', 'japan', 'thailand'].flatMap((id, i) => [
    { clip: 'globe', from: 0.6 + i * 1.6, bars: 0.5, volume: 0.35 }, { clip: `country-${id}`, from: 0, bars: 0.75, volume: 0.25 },
  ]),
  { clip: 'cup', from: 0.9, bars: 1, volume: 0.5 },
  { clip: 'two', from: 0, bars: 2, volume: 0.4 },
  { clip: 'duel', from: 0.4, bars: 3, volume: 0.8 },
  // One match: the golden hoop fills the bar, and the bar is the Mega Dunk.
  { clip: 'golden', from: 0.6, bars: 2.5, volume: 0.9 },
  { clip: 'mega', from: 0, bars: 2.5, volume: 1 },
  { clip: 'title', from: 0.32, bars: 1.5, volume: 0.5 },
];
const startOf = (clip, nth = 0) => {
  let at = 0;
  for (const cut of cuts) {
    if (cut.clip === clip && nth-- === 0) return at;
    at += cut.bars;
  }
  throw new Error(`${clip} is not in the film`);
};
export const bars = cuts.reduce((sum, cut) => sum + cut.bars, 0);

/** `at` is the clip that the words begin with, and `long` how many bars they stay. `*yellow*`. */
const words = (at, long, text, { later = 0.05, middle = false, nth = 0 } = {}) =>
  ({ at: (startOf(at, nth) + later) * BAR, seconds: long * BAR, text, middle });
export const captions = [
  words('dunk', 0.95, 'Score in the *goal...*'),
  words('dunk', 0.95, '...or the *hoop!*', { later: 1.3 }),
  words('team', 1.55, 'Make *your* *own* *team*', { middle: true }),
  words('globe', 1.2, 'Travel the *world*', { middle: true }),
  words('cup', 0.9, 'Win the *cup!*', { middle: true }),
  words('two', 1.85, 'Play *together...*', { middle: true }),
  words('duel', 1.5, '...or against *each* *other!*'),
  // Longer than the film, so that it goes dark with these words still there.
  words('title', 3, 'Let\'s *play!*', { nth: 1, later: 0.4, middle: true }),
];
/** The game's own coloured bands, which have covered everything when these clips begin. */
export const wipes = [startOf('title'), startOf('team'), startOf('globe'), startOf('two'), startOf('title', 1)].map((bar) => bar * BAR);

/** Sounds of the game that no clip makes: a whoosh with each wipe, and the logo landing. `at` is in seconds of the film. */
export const extras = [
  ...wipes.map((at, i) => ({ file: `assets/audio/dodge-whoosh-${(i % 3) + 1}.ogg`, at: at - 0.3, volume: 0.6 })),
  ...[0, 1].map((nth) => ({ file: 'assets/audio/mega-dunk.ogg', at: startOf('title', nth) * BAR + 0.31, volume: 0.9 })),
];
