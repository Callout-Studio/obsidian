# Inserting callouts

A user can add a callout in many ways: with a command, from Quick insert, from the
list after `[!`, or with a command they made. All of them build the text with the same
functions, so the same callout is always written in the same way.

## Writing the text

`src/editor/calloutWriter.ts` makes the text:

| Function | Makes |
| --- | --- |
| `buildBlockHeaderToken` | `[!tip]- Tip` |
| `buildHeadingToken` | `[!tip]` |
| `buildInlineToken` | `[!tip]` |
| `buildInlineContentToken` | `[!tip]{text}` |

Three rules to know:

- **A block callout always gets a title.** Without a title Obsidian invents one from the
  ID, and that may not be the callout's name.
- **A heading gets no title of its own.** The user's heading text is the title.
- **Only block callouts have a fold mark** (`+` or `-`). In a heading, `[!tip]- Title`
  is a callout with the title `- Title`.

`options.matchedId` is the ID to write. The user may have picked the callout by one of
its aliases, and then that alias is written. Callers get it from `matchedCalloutId`.

## Wrapping and inserting

The commands **Wrap in callout** and **Insert empty callout** choose the role by
themselves (`smartCallout.ts`):

| Where the cursor is | Wrap makes | Insert makes |
| --- | --- | --- |
| At the start of a heading | A heading callout | A heading callout |
| Elsewhere in a heading | A heading callout | A pill |
| Some words of a line are selected | A pill with these words | A pill (the selection is not used) |
| On an empty line | An empty block | An empty block |
| Anywhere else | A block around the paragraph | A pill |

They write a callout without an ID, like `> [!` or `[!]{words}`, and then open the list,
so the user picks the callout.

If a role is turned off, or the pill would break the Markdown around it, they use a
block. In code and in math they use a block too. In a heading, **Wrap in callout** makes a
heading callout instead.

To know if a pill works, `pillFits` puts it into a copy of the note and reads the whole copy.
The line alone is not enough: next to a `$`, a pill can turn two prices into a formula, and
the other `$` can be on another line.

### What gets wrapped

Wrapping a selection sounds easy: put `>` before each line. But then lists, tables and
code blocks can break. So `wrapRange.ts` first plans the range, and then
`CalloutBlockTools.ts` writes it.

1. The target is the selected lines, or the paragraph at the cursor.
2. The target grows so that nothing is cut in the middle: a table, a code block, a
   nested callout, or a list item with the lines under it.
3. If the lines are inside a quote or a callout, the new callout goes inside it too. If
   the header line of a callout is in the target, the whole callout is wrapped.
4. A blank line is added above or below when it is needed. Without it, Markdown would
   join the callout with its neighbor.
5. Frontmatter is never wrapped.

### Unwrapping

**Unwrap from callout** takes away the innermost callout at the cursor: first a pill,
then a heading, then a block. The title of a block stays as a line of text. If the callout
cannot be removed safely, the note is not changed and the user is told why.

> [!IMPORTANT]
> Write with one `replaceRange` or one transaction. Then a single Undo brings the note
> back.

## Quick insert

Quick insert is a window with a searchable list of all callouts
(`QuickInsertModal.ts`). It writes block callouts only.

- Each row is a real callout that Obsidian draws. The rows are drawn 30 at a time, or
  hundreds of callouts would freeze the window.
- The search looks at IDs, names and aliases, and the best match is first. The row shows
  the callout as it will be written: a search for `tldr` shows the title *Tldr*, and the
  note gets `[!tldr]`.
- The chosen source (**All**, **Built-in**, the theme's name or **My callouts**) is
  remembered on this device only.

The window covers the note, so it must remember where to write. `targetMarkdownEditor.ts`
finds the editor when the window opens and checks it again on insert. If the note was
closed or is in reading view, nothing is written and a notice says why.

## Where the code is

| File | What it does |
| --- | --- |
| `src/editor/calloutWriter.ts` | Builds the text |
| `src/editor/smartCallout.ts` | Chooses the role |
| `src/editor/wrapRange.ts` | Plans which lines to wrap |
| `src/editor/CalloutBlockTools.ts` | Writes and removes callouts |
| `src/editor/unwrapAnyCallout.ts` | Finds which callout to remove |
| `src/editor/targetMarkdownEditor.ts` | Finds the editor for Quick insert |
| `src/settings/QuickInsertModal.ts` | The Quick insert window |
