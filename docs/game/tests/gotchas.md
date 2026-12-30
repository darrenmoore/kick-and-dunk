# Testing: gotchas

## A test is suddenly back on the title screen

It says `element(s) not found`, and `navigated to` in the call log: the page was reloaded. Saving a file did that until `tests/e2e/vite.config.ts` stopped
it. If it comes back, look at whether `playwright.config.ts` still starts Vite with that file.

## Something that shows for a moment is never seen

It passes alone and fails on a busy computer, and the picture of the failure looks right. At four times the speed, a look round the arena is over
between two looks of `expect()`. Use `glimpse()`, or let that part run in `realTime()`.

## Everything is slow

The computer is shared with the owner and their other projects. Look at the load, and at what uses it:

```powershell
(Get-CimInstance Win32_Processor).LoadPercentage
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Id, ProcessName, CPU, StartTime
```

A `chrome-headless-shell` with a lot of processor time is a test browser that draws on the processor. One such browser used almost half of this
computer. If you started it, close it by its id. If not, tell the owner.

## Every file fails with `reading 'config'`, or Vitest finds no tests

The shell is in `c:\dev\…` with a small `c`. Start it from the same path with a capital `C:`, in PowerShell.

## `NOT CHECKED: nobody has said which browser tests these reach`

`npm run check` does not know a file. Add a line to `REACHES` in `scripts/check.mjs`, with one short test. When it `names browser tests that are not there`,
a test was renamed: write the new name.

## `browser tests are running already`

Something listens on 5290 or 3290: another session is testing, or a run was left behind. Wait, or look who started it.

## A browser test cannot find a player or arena

It sees only `tests/fixtures/content/`. See [the gotchas of the tools](../tools/gotchas.md).

## Fails once, then passes, with nobody saving files

In the simulation it is a real bug in the seeding or the stepping. In the browser it is mostly a press that came before the page was ready: wait
for what a person would wait for, such as the button having the focus.
