---
name: improve
description: Turn what went wrong or was slow in this session into rules the next agent will not have to learn, and cut what is no longer true from AGENTS.md, the skills and docs/game. Use when the owner says `/improve`, asks how we could work better or faster, when the improve hook asks for it, or at the end of work that hit friction.
---

# /improve

Fix the instructions, not the code. Every line that does not change a decision costs the next agent attention, so a round **removes as well as
adds**. The next agent should read less and get it right sooner.

The hook `.claude/hooks/improve-nudge.mjs` asks for steps 1 and 2 once a session, after its first commit that is not `chore` or `docs`. "Nothing worth
writing down" is a complete answer to it.

## 1. List what went wrong

From this session: what you did, how it was caught, what it cost, how you fixed it. Name the file and the number.

- Include mistakes that you caught yourself. They are the likeliest to come back.
- Include **time**: a command run again without need, a full test run for a small change, a wait that proved nothing.
- Skip what cost nothing.

Then read `.git/agent-slips.log`, which every session adds to and git never keeps. One line for each slip, without anybody's name:

```text
YYYY-MM-DD | kind | the slip in a few words | the file with the rule, or none
```

A slip that is in there twice already is a real gap, however small it looks today. Add this session's.

## 2. Decide

| | |
|---|---|
| **There is a rule already** | Do not write it again. Ask why it did not work, and fix that: it is mostly in a place you never opened, or says it too late. Broken twice before? More words will not help: offer the owner a script, test or hook that enforces it |
| **A real gap** | Write it down |
| **Just once** | Drop it |

More than two or three new rules from one session means that you misread your mistakes.

For what is there already: **correct** a rule whose facts moved, after checking the new fact in the code. **Merge** a rule that is in two places, and link.
**Delete** one whose subject is gone, after a search that finds nothing. **Leave** what the owner decided, and ask them instead.

## 3. Write it, short

Search `AGENTS.md`, `.agents/skills/` and `docs/game/` for it first. Then one home:

| It is about | Home |
|---|---|
| How one part of the game works, or bites | that folder in `docs/game/`, mostly its `gotchas.md` |
| Running or writing tests, and how long they take | `docs/game/tests/` |
| A step of a job | the skill for that job |
| This computer, the shell, or all the code | `AGENTS.md` |
| What the owner likes | your own memory, not the repo |

State the rule, then what breaks without it. Keep one measured number as the proof, and drop the story. No "consider whether". The repo is public: "the
owner" and "their daughter", never a name.

## 4. Cut

Look for the same rule twice, files that were renamed or deleted, three examples where one is enough, and numbers that a script could measure. Cut
the sentences, never the fact: a rule without its proof is argued with next month.

Before cutting a line, look how old it is: `git log -1 --format='%ad %s' --date=short -S'<a few words of it>' -- <file>`. Changed in the last 14 days, or not
committed yet? Another session may just have learned it. Ask the owner, unless it is a plain double.

## 5. Finish

- `wc -w` of every file you touched, before and after. `AGENTS.md` is read for every task: at most 2,000 words and 200 lines. A skill: 1,500 words.
- `npm run skills:sync` if you touched a skill.
- Say in the chat what you added, corrected and removed, or `Removed: nothing` and why. It is committed with the work it came from, when the owner asks.

## Not allowed

- A rule without something that really went wrong.
- Your own taste written down as a law.
- Undoing what the owner decided.
- Changing code. Offer that as a piece of work.
