# Do and don't

## Do

- **Time the small thing first.** On 30 December a job to make tests faster ran for 100 minutes, and timed one small change only in the last two.
- **Set a limit before a long job,** and say what you have when it is reached.
- **Pick Node before a browser.** A rule takes seconds there.
- **Look at the screen you changed.** A picture takes seconds, and shows what no test does.
- **Write the processor load beside every time you measure,** or a busy computer looks like slow code.
- **Say what you did not check,** and every test that passed only the second time.

## Don't

- **Don't run all browser tests for one change.** It takes over ten minutes, and nearly all of it has nothing to do with the change.
- **Don't run two sets of tests at once.** They share ports and folders and spoil each other.
- **Don't save half-finished code while browser tests run.** A page that opens after that gets it.
- **Don't start programs through `npx` in a script.** It takes 4 to 8 seconds each time. Use `node node_modules/…`.
- **Don't write a test for words, colours or gaps.** It breaks at every improvement and finds nothing.
- **Don't loosen a test to make it pass,** or shorten a wait that proves that nothing happens.
- **Don't start a slow run again** before looking for one that was left behind.
- **Don't stop programs that you did not start,** not even a busy test browser: it may be another project's. Tell the owner.
