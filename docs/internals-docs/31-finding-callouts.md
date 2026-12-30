# Finding callouts

The plugin can find every callout in the user's notes. It uses this for three things:

- **Find callouts**, a sidebar that lists them all;
- the number next to *Find callouts* in a callout's `⋮` menu;
- **Scan for callouts**, a button that adds missing types to the settings.

Reading a big vault takes time, so the number and the scan run only when the user asks.
The sidebar reads the notes each time it opens, also at startup if it was left open.

## One way to read a note

`iterateDocumentCalloutLines` (`src/editor/documentCallouts.ts`) goes over a note and
returns its callouts. It skips code, comments, frontmatter, math and the inside of an HTML tag,
as in `<a title="[!tip]">`.

Everything that counts or changes callouts in notes uses it. So the number in a menu, the rows
in the sidebar and the changes made by *Replace in vault* always agree. Drawing does not use
it: Live Preview asks the editor's syntax tree, and Reading view starts from the finished HTML.

> [!WARNING]
> Do not search notes with your own regular expression. It will count a callout inside a
> code block, and the numbers will no longer match.

### Lists, quotes and code

A line that starts with a tab or four spaces can be code, or an item of the list above it.
The line alone cannot tell. So `src/editor/markdownContainers.ts` has two functions that read
the `>`, the bullets and the spaces at the start of a line:

| Function | Used for | How it reads the line |
| --- | --- | --- |
| `notePrefix` | A whole note | It knows which list items are open above the line. A blank line does not close them. |
| `markdownPrefix` | One line alone, as in Live Preview and on websites | It has to guess. A bullet after `>` and a tab is a list item, because there may be a list above. |

`markdownExclusions.ts` uses `notePrefix` to find the code. `markdownMath.ts` reads quotes and
lists with its own code (`placeOf`). If you change a rule for lists, check both.

The rules are only right if Obsidian reads a note in the same way. So
`e2e/stories/markdownAgreement.e2e.ts` opens about 120 short notes in the real Obsidian and
compares what is drawn with what the plugin finds. If you find a note that they read
differently, add it there first, and then change the code. Examples that say exactly what is
found are in `tests/documentCallouts.test.ts`.

### Math and prices

Math is found by `src/editor/markdownMath.ts`. It follows Reading view, so a callout is
skipped only when Obsidian draws it as part of a formula. Prices are the hard part:

| In the note | The callout |
| --- | --- |
| `$[!tip]$` | Skipped. It is part of a formula. |
| `costs $5 [!tip] and $10` | Counted. These are prices. |
| `from $5 [!tip] to 10$` | Skipped. Obsidian draws this as a formula too. |
| `$$` at the start of a line, and nothing closes it | The callouts after it are counted |

In the last row the plugin does not follow Obsidian on purpose. Obsidian draws the rest of
the note, the quote or the list item as a formula. But a formula that somebody is still
writing must not make callouts disappear from the list.

So never write a line that opens a new `$$` block into a note: the plugin would still show the
callouts after it, but Obsidian would not. `opensMathBlock` checks a line for this.

`tests/support/mathNotes.ts` has an example of each case. If Obsidian changes how it reads
math, change the examples first.

### Scanning a line again

Each line from `iterateDocumentCalloutLines` has two copies of its text. Hidden characters are
replaced one by one, so every position stays the same:

- `visible` hides code, comments and frontmatter.
- `withoutMath` hides the formulas too.

If you scan a line again, for example after you changed it, use `withoutMath` and pass
`mathHidden: true`. Without it, two prices can look like a formula, and the pill between them
loses its `{…}`.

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
| `src/editor/markdownContainers.ts` | Reads the `>`, the bullets and the spaces at the start of a line |
| `src/editor/markdownExclusions.ts` | Finds code, comments and frontmatter |
| `src/editor/htmlBlock.ts` | Finds raw HTML, which holds no math. The menu of a heading section uses it too. |
| `src/editor/htmlTags.ts` | Finds a tag or a comment inside a paragraph |
| `src/editor/markdownMath.ts` | Finds the math in a note |
| `src/editor/inlineMath.ts` | Finds the math in the text of one paragraph |
| `src/usage/CalloutOccurrenceIndex.ts` | The index |
| `src/usage/registerOccurrenceIndex.ts` | Keeps the index up to date |
| `src/usage/CalloutOccurrencesView.ts` | The sidebar |
| `src/usage/navigation.ts` | Jumps to a result |
| `src/usage/usageMenuItem.ts` | The number in the menu |
| `src/ui/sidebar*.ts` | Parts shared with *Review conversion* |
| `src/manager/ManualCalloutDiscovery.ts` | The scan |
