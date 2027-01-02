# Live Preview

Live Preview is Obsidian's editing mode that hides the Markdown marks. Obsidian
already draws block callouts there. The plugin adds the heading bars and the pills.

This is a CodeMirror 6 extension. If words like *decoration* or *widget* are new to
you, read the [CodeMirror guide](https://codemirror.net/docs/guide/#view.decorating-the-document)
first.

## What gets drawn

One view plugin, `calloutViewPlugin.ts`, reads the lines on the screen and makes
decorations:

| In the note | Decoration |
| --- | --- |
| Heading callout | A class on the line, and a widget in place of `## [!tip]` |
| Pill | A widget in place of `[!tip]` |
| Pill with text | One widget in place of all of `[!tip]{text}` |
| Link to a heading callout | A widget in place of the raw `[!tip]` in the link |
| Fold arrow of a heading | A widget at the end of the line |

Only the visible lines are read, and only if they contain `[!`. So a long note costs
the same as a short one. Code, math, comments and frontmatter are skipped, but never the
rest of their line.

In Source mode nothing is drawn.

### Pills side by side

Obsidian's editor reads `[!tip][!note]` as a reference link, `[text][label]`. It hides the
label itself, in one piece with the `]` before it. Two hidden parts then end at the same
place, and CodeMirror draws only the one that starts first. That one is Obsidian's, so a
widget in place of `[!note]` would not be drawn.

`isLinkLabel()` in `sourceTokens.ts` finds such a callout by the name of its node in the
syntax tree. Its text is hidden as usual, but the widget stands right after it, where
Obsidian hides nothing (`pillDecorations()` in `calloutViewPlugin.ts`).

## When the raw text shows

The user must be able to edit the callout. So when the cursor touches a callout, the
widget goes away and the raw text is shown:

- **Heading callout:** when the cursor is anywhere on the line. The bar keeps its
  color.
- **Pill:** when the cursor touches the `[!tip]` or its `{text}`.
- **Link:** when the cursor touches the link.

This happens only while the editor has focus.

> [!WARNING]
> The selection is frozen while the mouse button is down. Without this, clicking a
> pill would replace it with raw text during the click, the text would jump, and the
> cursor would land in the wrong place. `livePreviewState.mousedown` tells if the
> button is down.

On a phone Obsidian sets this flag on each move of the cursor and clears it 700 ms
later. So a widget can appear a little late there. That is normal.

## When it draws again

The decorations are rebuilt when:

- the text, the visible part or the syntax tree changes;
- the cursor or the focus changes, or the mouse button is released;
- a section is folded or unfolded;
- a callout or a setting changes. `refreshAllCalloutEditors()` sends this signal to
  every open editor, including table cells, canvas cards and embeds.

Each widget has a key made of everything that changes its look. CodeMirror keeps the
old DOM when the key is the same, so nothing flickers.

> [!IMPORTANT]
> If you add something that changes how a widget looks, add it to the key. If you
> forget, the widget keeps its old look until the note is closed.

## Pills with text

The text in `{…}` can hold links, bold, math and more. The plugin does not parse it.
It asks Obsidian's `MarkdownRenderer` (`contentPillRender.ts`) and keeps the last 256
results.

The result must be one paragraph. If the text turns into something else, like a list,
the pill shows it as plain text.

The text has the class `markdown-rendered`, so a theme's rules for Reading view reach it
too. If a pill looks wrong in one theme only, look there first.

## Clicks

| Click on | What happens |
| --- | --- |
| A pill or a heading's icon | The cursor goes to the ID, ready to edit |
| Text inside a pill | The cursor goes to that letter, or to the start of the text if it has formatting |
| A link inside a pill | The link opens |
| The icon in front of a link | The link opens |

A right-click does not move the cursor (`contextClick.ts`). If it did, the callout
would turn into raw text under the menu.

## Folding a heading

The arrow uses Obsidian's own fold, so the section folds in the same way as with the
arrow on the left. The user can hide our arrow with **Show fold arrow**. It is also
hidden when Obsidian's own *Fold heading* setting is off.

The arrow folds on `click`, not on `mousedown`. On a phone the finger is still down at
`mousedown`. If the section folded then, the rest of the tap would land on Obsidian's
own `…` mark and unfold it again.

## The space above a heading

The user can ask for a gap above each heading callout. It is an empty block widget
from `headingGapField.ts`.

It is not a CSS margin, for a reason. CodeMirror measures each line to know where the
cursor is, and it does not see margins. With a margin the cursor lands in the wrong
place.

## Where the code is

All in `src/editor/livepreview/`:

| File | What it does |
| --- | --- |
| `calloutViewPlugin.ts` | Finds the callouts and makes the decorations |
| `widgets.ts` | The widgets and their clicks |
| `contentPillRender.ts` | Draws the text inside a pill |
| `sourceTokens.ts` | Skips code, math, comments and frontmatter |
| `fold.ts` | The fold arrow |
| `headingGapField.ts` | The space above a heading |
| `refresh.ts` | Redraws every open editor |
| `contextClick.ts` | Keeps the cursor still on a right-click |
