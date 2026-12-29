---
name: work
description: Track pieces of work under docs/build/, where the folder a piece sits in is its status and its number is the order. Use to start, plan, finish or report on work, for example "what's next", "start the arena tool", "how far did we get", "is 001 done".
---

# /work

```text
docs/build/
  active/010-<name>/   to do, lowest number first
  done/010-<name>/     finished
  parked/              only if the owner asks: work that is paused, or ideas for later
```

The parent folder is the status. Move the folder to change it (`git mv` once the repo uses git) and
never rename it. The lowest number in `active/` is the current work,
unless "What comes next" in `PROGRESS.md` gives another order. Numbers go up in tens so something
can be slotted in between (`015-...`). `active/initial/` is not a piece of work: it holds the reference
pictures, the roadmap, and `PROGRESS.md` with the list of folders and the play sessions.

## Starting

1. Read the folder's README and the matching part of the roadmap, and look at what is already built.
   Where they disagree, the folder wins. Then read the `docs/game/` folders for the parts it touches.
2. Agree the plan in chat: a few lines on what will exist at the end and what is left out. Ask only
   what changes what you build; otherwise pick a default and say which.
3. Tick steps off in the README as they land, and add decisions as they are made.

Add a new folder only when the owner agrees. Its README has what exists at the end, steps, what is left
out, decisions and "Done when"; copy an existing one, and add it to the list in `PROGRESS.md`. A small
change needs no folder.

Build the thinnest version that can be seen running first, then improve it.

## Reporting progress

Checklists are claims. Check them against the code before repeating them, and correct
them when they are wrong. Answer with where we are, the one next step, and anything blocking.

## Stopping halfway

Write a "Where we are" section in the folder's README: what works, what is half done and what comes
next, enough for someone with no memory of this session.

## Finishing

Bring `docs/game/` up to date first: the folder README names what this piece of work must leave there.
Write it from what you learned building it, while you still know it, and follow "Keeping these true" in
`docs/game/README.md`.

Go through "Done when" one item at a time and say how each was checked. Items marked
(owner) need a person: list them, do not tick them. If anything
is unfinished, say so and leave the folder where it is until the owner agrees to move it.
