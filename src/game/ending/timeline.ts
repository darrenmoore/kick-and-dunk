/** Things to do later, by a clock that only moves when it is told to, so that nothing goes off behind a hidden page. */
export function createTimeline() {
  let waiting: { after: number; run(): void }[] = [];
  return {
    /** Seconds from now. */
    in(after: number, run: () => void): void {
      waiting.push({ after, run });
    },
    advance(seconds: number): void {
      for (const each of waiting) each.after -= seconds;
      const due = waiting.filter(({ after }) => after <= 0).sort((one, two) => one.after - two.after);
      waiting = waiting.filter(({ after }) => after > 0);
      for (const { run } of due) run();
    },
  };
}
