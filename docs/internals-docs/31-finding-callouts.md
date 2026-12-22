# Finding callouts

The plugin can find every callout in the user's notes. It uses this for three things:

- **Find callouts**, a sidebar that lists them all;
- the number next to *Find callouts* in a callout's `⋮` menu;
- **Scan for callouts**, a button that adds missing types to the settings.

Reading a big vault takes time, so the number and the scan run only when the user asks.
The sidebar reads the notes each time it opens, also at startup if it was left open.

## One way to read a note

`iterateDocumentCalloutLines` (`src/editor/documentCallouts.ts`) goes over a note and
returns its callouts. It skips code, comments and frontmatter, but not math.

Everything that reads or changes notes uses it. So the number in a menu, the rows in the
sidebar and the changes made by *Replace in vault* always agree.

> [!WARNING]
> Do not search notes with your own regular expression. It will count a callout inside a
> code block, and the numbers will no longer match.

## The index

`CalloutOccurrenceIndex` remembers where each callout is. The sidebar and the menus both
use it.

- It is empty until somebody asks for it.
- A note that is open in the editor is read from the editor, so unsaved text counts too.
- After the first time, it stays up to date. It waits 150 ms after a change and reads
  only the notes that changed.
- It works in small steps, so typing stays smooth in a big vault.

`query(ids, role)` returns the results. `My Type` and `my-type` count as the same
callout.

### Zero must be true

If a note could not be read, the status of the index is `partial`. The screen then says
that the results are incomplete. It never shows `0`.

This matters. A user who sees `0` may delete the callout.

## The sidebar

The sidebar has a type picker and a format filter. Only these two are saved with the
workspace. The results are found again each time.

| What | How it works |
| --- | --- |
| A long list | 100 results are drawn, and more when the user scrolls |
| A click on a result | Opens the note, scrolls to the callout and lights it up |
| The cursor in a note | The result it stands on is marked in the list |

Before a jump, the note is checked again. If its text changed, the same line is looked
for. If that line is gone, or there are two of it, the user gets a message and the list
is refreshed.

### Why rows far away are hidden

Each time the cursor moves, the browser measures the whole window, also the sidebar. With
thousands of rows this made typing slow. So groups of results that are far from the
visible part keep their height, but their rows are not drawn (`sidebarParking.ts`).

If you measure a row or scroll to it, call `unparkGroupOf()` first. A hidden row has no
size.

## The number in the menu

The menu waits up to 200 ms for the number. After that it opens without it, and the
number appears when it is ready.

If the number is 0, *Replace in vault* and *Convert uses to plain text* are not offered.

## Scan for callouts

The scan looks for types that notes use and the settings do not have. It adds a row for
each one. The rules:

- It starts only from the button.
- It only adds. It never removes a type and never changes a note.
- It is all or nothing. If a note cannot be read, or if a note, a setting or the theme
  changes during the scan, nothing is added.
- A new row looks like the default fallback callout until the user edits it.
- Types that only the theme knows are not added. A note must use them.

The new rows are first saved to the file and only then shown. So a failed save leaves
nothing half done.

## Where the code is

| File | What it does |
| --- | --- |
| `src/editor/documentCallouts.ts` | Reads the callouts of one note |
| `src/usage/CalloutOccurrenceIndex.ts` | The index |
| `src/usage/registerOccurrenceIndex.ts` | Keeps the index up to date |
| `src/usage/CalloutOccurrencesView.ts` | The sidebar |
| `src/usage/navigation.ts` | Jumps to a result |
| `src/usage/usageMenuItem.ts` | The number in the menu |
| `src/ui/sidebar*.ts` | Parts shared with *Review conversion* |
| `src/manager/ManualCalloutDiscovery.ts` | The scan |
