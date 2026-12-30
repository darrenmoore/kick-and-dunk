# Tool pages

Each page in `tools/` makes one kind of thing: a player, an arena, [a move](../moves/README.md#the-page), later an effect. The owner
and their daughter use them, so a page needs no explaining: one view of the real thing, one short panel,
Save. No timeline, no tabs, no settings only a programmer would understand. Two only show things, and have nothing to save:
[the library](../library/README.md), which has tabs (so does the sound page, because choosing music is a job of its own), and `/tools/games/`, which has a timeline because it plays
[saved games](../match/saved-games.md).

- [new-tool.md](new-tool.md): add a page, from an empty folder to a passing test.
- [gotchas.md](gotchas.md): what you see, why, and what to do. Read it before you press Save anywhere.

What the pages edit is explained elsewhere: [players](../character/README.md),
[arenas](../arena/README.md), [moves](../moves/README.md), [saved files and settings](../content/README.md).

## How a page works

Every saved thing is an `Entry` (`tools/shared/files.ts`): `saved` is what is in the file, `draft` is what
is on screen. A change makes a new draft and hands it to the view, the list and the save bar. A draft is
never changed in place, because a new object is how the rest of the page knows something changed. A page
holds a list of entries, so work on one is kept while another is open.

| Shared file | What it gives you |
|---|---|
| `tools/shared/files.ts` | Loading everything of one kind, saving, `isUnsaved`, names for copies |
| `tools/shared/save_bar.ts` | Save, Undo and the line above them; `tell` for a message over the picture with a button for each answer |
| `tools/shared/controls.ts` | Name box, slider, colour, radio and tick box, reading and writing by function. The slider and colour come bare, with no visible label |
| `tools/shared/rows.ts` | A line with a label, a slider or colour, and its value; and a part that folds |
| `tools/shared/dom.ts` | `el` to make an element, `byId` to find one from `index.html` |
| `tools/shared/style.css` | Colours, buttons, panel, notice. A tool's own CSS is mostly its layout |
| `src/presentation/stand.ts` | One thing on a little round pitch, or in the middle of the real one: turning, zoom, Game view |
| `src/presentation/viewport.ts` | The canvas and frame loop. Resizes itself, stops while the tab is hidden |
| `src/content/client.ts` | The calls to the server. `server/content.ts` answers them |

Inside a tool, `main.ts` owns the list and the buttons, `panel.ts` the controls and `stage.ts` the 3D view.
`tools/arena/` is the plainest to read, but it can only copy or change what is already there. Follow
`tools/character/` for New, for starting with nothing saved, and for working with the server off.

## What must stay true

Losing her work is the worst thing a tool can do.

- Switching to something else keeps the draft. Leaving or reloading with unsaved work asks first
  (`beforeunload` in `main.ts`).
- Undo and "Bin it" ask first.
- Anything that changes many things in one click can be undone, even for something never saved. "Surprise
  me" keeps `beforeSurprise` for this, because without a file there is nothing else to go back to.
- A failed save keeps the draft and says so. Changes made during a save stay unsaved, not lost.
- A file that will not open is named in a notice and never replaced. `saveEntry` asks the server for every
  taken name before choosing an id, and that list includes the broken ones.
- A file edited by hand, or in another tab, since the page read it is not written over: `saveEntry` throws
  `ChangedElsewhere`, and the save bar asks which one to keep.
- No two entries share a file, or saving one silently wipes the other.
- The id is chosen at the first save and stays when the name changes. Settings refer to it, and a new id
  would leave the old file behind.
- Saving in one page never reloads another (`quietSaves` in `vite.config.ts`).

## Do

- Take lists, labels and slider limits from the game (registries in `src/presentation/`, limits in
  settings), so that something new shows up here with no work on the tool.
- Say what is wrong in words she can act on ("Give your player a name, then you can save.").
- Give every control a real label, or an `ariaLabel` if it only shows a symbol. Screen readers and the
  browser tests both find controls by it.
- Move code to `tools/shared/` when a second tool needs it, with its CSS, not before: one user is not
  enough to know its shape. Then check the tool it came from still looks right.

## Do not

- Do not test Save on port 5280: it writes the owner's real files. [gotchas.md](gotchas.md) says what to
  use instead.
- Do not save on every change. Save means "I like it", and Undo needs something to go back to.
- Do not add a control because the file has the field. Each one makes the page harder for a child; rare
  things can be edited in the JSON.
- Do not keep a value only in a control. `refresh` writes the draft back over it.
