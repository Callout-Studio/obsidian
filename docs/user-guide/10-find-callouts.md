# Find callouts

**Find callouts** is a sidebar panel that answers "where did I use this callout?"

It lists every use across your notes and takes you to the exact line.

![Find callouts showing every use of project, grouped by note](../../assets/user-guide/find-results.svg)

## Open the sidebar

When you first install Callout Studio, a **Find callouts** tab is added to the right sidebar. Select it to open the panel.

You can also open it with:

- **Callout Studio: Find callouts** in the Command Palette. It starts on **All types**.
- **Find callouts** in a callout's three-dot menu. It starts on that callout.

Both start with **All formats**.

![The Find callouts item in a callout's three-dot menu, with the number of uses](../../assets/user-guide/row-menu.svg)

If you close the tab, it stays closed, and updates don't add it again. Obsidian remembers its place in your workspace like any other tab.

## Choose a type and a format

The type picker sits at the top. Click it and type to search.

![The open type picker, with registered and unregistered types](../../assets/user-guide/find-picker.svg)

It lists, in this order:

1. **All types**, every use in your vault.
2. **Registered callouts**, the ones Callout Studio knows.
3. **Unregistered callouts**, found only in your notes.

Choosing an unregistered type does not save it. To register it, use **My callout types → Scan for callouts**.

The filter icon beside the picker narrows to one format.

![The format menu: All formats, Heading, Inline and Block](../../assets/user-guide/find-formats.svg)

<details>
<summary>More about the type picker</summary>

Saved types include their aliases in the results. Different spellings of one type share one option.

Unregistered options update as your notes change and exist only in this sidebar. They use the **Default fallback callout**'s icon and color, or your theme's look if the theme owns the type.

Built-in and saved types are listed even when unused. A theme-only type appears when a note uses it.

If you remove the last use of the selected type, it stays selected and shows zero matches.

</details>

## Navigate through occurrences

Results are grouped by note. Each row shows the format, the line number and up to two lines of Markdown. The summary above counts them, such as **131 occurrences in 15 files**.

- **Click a row** to go to that callout.
- **Ctrl-click** (Command-click on a Mac) to open it in a new tab.
- **Click a note's name** to open the note from the top.
- **Click the triangle** to fold a note's results.

The callout you jump to glows briefly in its own color. Your cursor does not move, so the callout stays rendered. Click it in the note to edit it.

<details>
<summary>What happens when you jump to a callout</summary>

The note opens in editing mode. A note in Reading view uses your default editing mode.

A callout that fits on screen is centered, and a taller one is aligned by its top. A folded section around it unfolds.

Keyboard focus stays in the sidebar, so you can keep moving through results. On a phone or tablet, the sidebar closes first and no keyboard opens.

In Source mode, the callout's lines are tinted instead of glowing.

An open editor for that note is reused. Switching away, changing filters or closing the sidebar cancels a jump that is still opening. If the callout moved or can't be told apart, the list updates instead of jumping to the wrong text.

On some systems, Settings can't close by itself. Close it to reach the sidebar.

</details>

<details>
<summary>How the list behaves</summary>

The picker and summary stay put while results scroll. The list shows 100 results at first and loads more as you scroll. Several inline callouts on one line count separately.

The current note's name is highlighted. Switching to another note scrolls to its section, if it has matches. Changing filters keeps you near the same place.

A folded note keeps its count, and stays folded until you choose another type or format.

The clicked row stays highlighted until you click or type in the note. Updating the list keeps keyboard focus on the same row.

A thin line runs across the top while a slow scan is working. A line in orange says some notes couldn't be read.

</details>

### Follow your cursor

While you edit, the row for the callout your cursor is in is highlighted:

- An inline callout, while the cursor touches it.
- A heading callout, while the cursor is on its line.
- A block callout, while the cursor is anywhere inside it.

In nested callouts, the innermost one that is in the results wins.

The list scrolls just enough to show that row. It never takes keyboard focus. A folded note stays folded: you see its name instead.

Reading view has no cursor, so nothing is highlighted. Scrolling alone doesn't move the highlight.

## Usage counts in menus

A callout's three-dot menu shows how many times it is used, across all formats and aliases. At 0, **Find callouts** is greyed out.

On a large vault the number may fade in a moment after the menu opens. An incomplete scan is labelled, never shown as zero.

## Scanning behavior and exclusions

Nothing is scanned at startup, unless you left the Find callouts sidebar open. The first time you open Find callouts, it reads your notes. After that it follows your changes by itself, including unsaved edits. Nothing is uploaded or saved to your settings.

Not counted as uses:

- Code blocks and inline code. For Obsidian, a paragraph that starts with four spaces or a tab is code too, except in a list.
- Note properties (YAML frontmatter).
- `%%` comments.
- Math, such as `$[!tip]$`. A price, such as `$5`, is not math, unless Obsidian draws it as part of a formula.
- Escaped tokens, link labels that look like callouts, and wikilinks.

<details>
<summary>What the counts mean</summary>

Counts are about what your Markdown says, not about what is drawn on screen. An unfinished inline callout, one inside another, or a theme's heading syntax is still counted.

If some files can't be read, the results are labelled incomplete and the notes are listed. A later change, or reopening the sidebar, tries again.

A scan that takes more than two seconds shows its status above the results.

</details>
