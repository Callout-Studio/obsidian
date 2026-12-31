# Commands & hotkeys

Callout Studio adds commands to Obsidian's Command Palette. Press `Ctrl+P` (`Command+P` on a Mac) and search for **Callout Studio**.

![The Command Palette listing Callout Studio's commands](../../assets/user-guide/command-palette.svg)

No keyboard shortcut is set by default.

**Insert empty callout**, **Wrap in callout** and **Unwrap from callout** edit your note. They appear only when you are editing a note, not in Reading view.

**Save a copy for other apps** appears only while a note is open. It is also in the note's own menu. See [Show a note in another app](14-import-export-and-sharing.md#show-a-note-in-another-app).

## Insert an empty callout

Run **Insert empty callout**, then pick a type from the list. Your existing text never changes.

The cursor's position decides the format:

- **On an empty line:** a block callout.
- **At the start of a heading,** before or on its `#`: a heading callout, `## [!example] My heading`.
- **Anywhere in a line of text:** an inline callout, `Some [!example] text`.

<details>
<summary>When you get a block callout instead</summary>

You get a block callout on a new line below when an inline one can't go there: in code or math, at the start of a quoted line, on a block callout's first line, or right before `{`. The same happens while inline callouts are turned off.

Inside a code block or a `$$` block, the new callout becomes part of that block. Move the cursor out first.

On a heading that is already a heading callout, a message says so and nothing changes.

</details>

A new block callout gets a blank line around it when it would touch other text. Inside a callout, it nests. It never writes into the note's properties.

## Wrap text after writing it

Write first, choose the callout later. Select text, run **Wrap in callout** and pick a type.

- **A heading, or the cursor on one:** a heading callout, `## [!example] My heading`.
- **Part of a line:** an inline callout, `Some [!example]{selected words} here`.
- **A whole line, several lines, or the cursor in a paragraph:** a block callout.

Spaces at the ends of the selection stay outside an inline callout. Part of a heading's title becomes an inline callout inside the heading.

If you close the list without choosing, an unfinished `[!]` stays. **Undo** once removes it.

<details>
<summary>When a selection becomes a block callout instead</summary>

An inline callout is written only where it works. These get a block callout: text in code, math or a link, a `$` that would turn the callout into math (such as `$PATH` after `$HOME`), the start of a quoted line, a block callout's first line, a `{` or `}` without its partner, a `|` between table cells, or part of another inline callout.

The same happens while inline callouts, or their text, are turned off. While heading callouts are off, a heading is treated like any line. On a heading that is already a heading callout, nothing changes.

</details>

### Block callouts

```md preview
> [!example]
> This is the idea I want to highlight.
> It can be one paragraph, a table, a code block, or a longer selection.
```

You don't have to add every `>` yourself, even around tables and code.

#### What gets wrapped

- **With a selection:** the lines it touches. A line reached only at its very start is left out. A paragraph is split where the selection starts or ends.
- **Without a selection:** the paragraph under the cursor, up to the blank lines around it. A heading right above or below stays out.
- **On an empty line:** an empty callout, ready to type into.
- The note's properties are never wrapped.

Code and math blocks, tables, HTML blocks, callouts, and a list item with its sub-items are always wrapped whole. Sub-items after a blank line are left out, unless you select them too.

A blank line is added when the new callout would touch other text, so Obsidian doesn't merge them.

#### Inside a callout

Wrapping text inside a callout nests the new one:

```md preview
> [!example]
> Here is the main explanation.
>
> > [!example]
> > This smaller callout is nested inside the first callout.
```

To wrap the whole callout from outside, put the cursor on its first line (the one with `[!example]`), or include that line in your selection.

You can also select several callouts and wrap them together. Each stays its own callout inside the new one.

<details>
<summary>Quotes and heading callouts</summary>

A plain blockquote has no first line like that, so wrapping text in a quote always puts the callout inside the quote.

A heading callout works only outside block callouts. If you wrap one, it becomes an ordinary heading that starts with an inline callout.

</details>

## Unwrap a callout

Put the cursor in a callout and run **Unwrap from callout**. It removes one callout and keeps the content.

It always takes the innermost one:

1. An inline callout at the cursor: `[!example]{some words}` becomes `some words`.
2. Otherwise, the heading callout on that line: `## [!example] My heading` becomes `## My heading`.
3. Otherwise, the block callout around the cursor.

So nested callouts come off one level at a time.

<details>
<summary>What is left behind</summary>

Without text of their own, `[!example]` becomes `example`, and `## [!example]` becomes `## example`. This is what **Convert uses to plain text** leaves too.

A block callout's title stays as a line of its own. A blank line is added if text sat right above it. A callout indented under a list item stays in that item.

An inline callout that holds another, or whose `{` never closes, is left as it is, and a message says so. So is one whose removal would change a formula, such as `$x$[!example]{5}`.

</details>

## Show, hide, and assign shortcuts

Open **Settings → Callout Studio**, then **Commands and shortcuts** under **Editor**.

![The commands page, with your commands and the built-in ones with their switches](../../assets/user-guide/command-manager.svg)

- **Turn a built-in command on or off** with its switch.
- **Set a shortcut:** click **⊕** to open Obsidian's Hotkeys settings for that command. A phone hides this button.
- **Edit** one of your commands with the pencil, or **delete** it with **✕** or the **Delete** key. Deleting asks first.

Each command shows its shortcuts, or **Blank** when it has none.

The ↺ in the **Built-in commands** heading turns them all on. It appears only while one is off.

Turn off **Save a copy for other apps**, and it leaves the menu of your notes too.

### When one of your commands is dimmed

A tag says why it can't run. Hover over it to read more; on a phone, the reason is under the name.

- **Paused by theme:** your theme supplies its callout, and the command writes a Heading or Inline callout.
- **Callout missing:** its callout no longer exists.

### Reusing a shortcut

Obsidian owns your shortcuts, and turning a command off keeps its shortcut. To give that key to another command, remove it in Obsidian's Hotkeys settings **while the first command is still on**. Otherwise the two can overlap later.

## Create a custom command

Make a command that writes a certain callout in a certain way, such as a collapsed warning or an H2 summary.

Click **+** in the **Your commands** heading. On a phone or tablet, use the **New command** row.

![Creating a command that wraps selected text in a collapsed Warning block](../../assets/user-guide/command-editor.svg)

1. Choose the **Callout type**. It starts on **Note**, and you can search it. **New callout**, at the end of the list, makes one for this command.
2. Choose the **Callout format**.
3. Choose the options for that format.
4. Check the **Command name**, which is how it appears in the Command Palette.
5. Click **Save**.

**Save** is dimmed when there is no callout to use, or when you already have an identical command.

The type list holds your registered callouts. A type that only exists in your notes appears in **Find callouts** until you register it.

### Actions

Every command has an **Action**:

- **Heading:** **Wrap selection** turns the line into a heading callout at your chosen level. **Insert new** adds an empty one on a new line.
- **Inline:** **Wrap selection** puts the selected text inside the callout. **Insert new** adds an empty one at the cursor.
- **Block:** **Wrap selection** wraps the selection. **Insert new** adds a new block.

A new command starts on **Wrap selection**. With nothing to wrap, it inserts an empty callout.

A **Block** command can also set the fold state:

| Fold state | Markdown |
| --- | --- |
| **Non-foldable** | `> [!example]` |
| **Foldable, expanded (+)** | `> [!example]+` |
| **Foldable, collapsed (-)** | `> [!example]-` |

Each custom command can get its own hotkey. It runs without opening a list.

Commands made before **Action** existed still wrap the selection. Their names now start with "Wrap in", and their shortcuts stay.
