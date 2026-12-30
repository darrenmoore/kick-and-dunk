---
name: work
description: Track pieces of work under docs/build/, where the folder a piece sits in is its status and its number is the order. Use to see, add, start, pause, finish or report on work, for example "what's next", "start 085", "park this", "how far did we get", "is 040 done", "make a work directory for this".
argument-hint: "[nothing | start <number> | progress [number] | new <name> | park <number> | done <number>]"
---

# /work

```text
docs/build/
  active/010-<name>/   to do or being done, lowest number first
  active/qa-1/         things that are built and still have to be tried, from every folder
  done/initial/        not a piece of work: pictures, roadmap, and PROGRESS.md with the order and the play sessions
  done/010-<name>/     finished
  parked/<name>/       only if the owner asks: work that is paused, or ideas for later. No numbers: they have no order
```

- **The parent folder is the status.** Move the folder to change it, with `git mv`, and correct the links to it. Keep its name, except that a
  number goes when it is parked. Pictures live in the folder they belong to, and move with it.
- **The lowest number in `active/` is next,** unless "What comes next" in `PROGRESS.md` gives another order.
- **Numbers go up in tens,** so that something can be slotted in between (`015-...`).
- **One piece at a time.** If another one is half done, say so before starting, and let the owner choose.

Read what comes after `/work` as one of the parts below. The owner mostly just says it in their own words, and that works the same.
Keep answers short.

## `/work`: what is there

One table of every folder in `active/`, in the order they will be done, then one line with what comes next and why.

| Folder | What is true now | |
|---|---|:---:|
| 085 Who is playing | Next. Nothing holds it up | ⚪ |

🟢 built, only checks left · 🟡 partly built · 🔴 waiting for something, say what · ⚪ not started

## `/work progress [number]`: how far are we

**A checklist is a claim, and so is a "Where we are".** Believe them in this order:

> the code, and what it does when you run it **>** the steps in the README **>** `PROGRESS.md`

Look for each step in the code before you repeat it. Correct the README where it is wrong, in both directions: work gets done in another folder
and nobody ticks it here. Change no code while you are only reporting.

Answer with one row for each step or group of steps, with the signs above, and then:

```text
Last: … Next: … In the way: … (or "nothing")
```

## `/work new <name>`: a new piece

**Only when the owner asks for it or agrees.** Something you noticed yourself is offered in one line, or becomes a line in the small wishes in `parked/README.md` or in the
folder it belongs to. A small change needs no folder.

1. Look for it in `active/`, `done/` and `parked/` first. If it is there, say where.
2. Take a number that puts it where it belongs in the order.
3. Write the README, like the others: **what we have at the end** in one or two sentences, what to read first, what is wrong now in the owner's
   words, steps, what is left out, decisions, and "Done when".
4. Add it to the table and the order in `PROGRESS.md`.
5. Stop there. Writing it down is not starting it.

The repo is public: "the owner" and "their daughter", never a name.

## `/work start <number>`: begin or go on

1. Read the folder's README and the matching part of the roadmap. Where they disagree, the folder wins. Then read the `docs/game/` folders for the
   parts it touches.
2. **Check what the README says about the code before you build on it.** It was written before other folders were finished. Something may be there
   already, or no longer be in the way.
3. Agree the plan in chat: a few lines on what will exist at the end and what is left out. Ask only what changes what you build, all at once;
   otherwise pick a default and say which.
4. Build the thinnest version that can be seen running first, then improve it.
5. Tick each step as it lands, and write down decisions as they are made. Whatever the owner says meanwhile that is not in the README goes in it.

## `/work park <number>`: stop halfway

Write "Where we are" in the folder's README: what works, what is half done, and what comes next, enough for somebody with no memory of this
session. Build nothing more. The folder stays in `active/`. It moves to `parked/` only if the owner says that it can wait.

## `/work done <number>`: finish

1. **Go through the steps and "Done when" one at a time,** and say how each was checked. Never tick what was not checked. Run all browser tests
   now, once: `npm run check -- --all`. While building, only what each change touches (`docs/game/tests/`).
2. **Something still to build?** Say so and stop. It stays in `active/` unless the owner says otherwise.
3. **Only checks left?** Copy each one to the `qa-` folder in `active/`, with this folder's number: things to try on the TV, to measure, or marked
   (owner) because they need a person. Say at the top of the README that they are there. The owner asked for this, so that built work does not
   stay open for weeks.
4. **Bring `docs/game/` up to date** from what you learned building it, while you still know it: "Keeping these true" in `docs/game/README.md`.
5. **Leave no loose ends in the chat.** Something left out goes in the folder where it will be done. Scratch files and everything you started are
   gone.
6. Move the folder to `done/`, and take it out of "What comes next" in `PROGRESS.md`.
7. **Look through the other folders in `active/`** for what this one has changed: steps that are done now, and things that were waiting for it.
8. Say what was finished, what the owner can try, and what is next. Commit only when asked (`/commit`).
