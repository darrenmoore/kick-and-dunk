/**
 * How long lists are written in a saved game: words with a space between them, and `right*40` for forty of the same in a
 * row. Most things stay as they are for many steps, so a list of thousands comes down to a line that can still be read.
 */
export function createRuns() {
  const words: string[] = [];
  const counts: number[] = [];
  let length = 0;
  return {
    get length() { return length; },
    /** No spaces and no stars in a word. */
    add(word: string, times = 1): void {
      if (times <= 0) return;
      length += times;
      const last = words.length - 1;
      if (words[last] === word) counts[last] = (counts[last] ?? 0) + times;
      else {
        words.push(word);
        counts.push(times);
      }
    },
    text: () => words.map((word, i) => (counts[i] === 1 ? word : `${word}*${counts[i]}`)).join(' '),
  };
}
export type Runs = ReturnType<typeof createRuns>;

export function wordsIn(text: string): string[] {
  if (!text) return [];
  return text.split(' ').flatMap((run) => {
    const star = run.lastIndexOf('*');
    return star < 0 ? [run] : new Array<string>(Number(run.slice(star + 1))).fill(run.slice(0, star));
  });
}

/** Whole numbers, each written as how much it differs from the one before. Steady change is then a run as well. */
export function createWholeNumbers() {
  const runs = createRuns();
  let last = 0;
  return {
    add(value: number): void {
      const whole = Math.round(value);
      runs.add(String(whole - last));
      last = whole;
    },
    text: runs.text,
  };
}

export function numbersIn(text: string): number[] {
  let last = 0;
  return wordsIn(text).map((change) => (last += Number(change)));
}
