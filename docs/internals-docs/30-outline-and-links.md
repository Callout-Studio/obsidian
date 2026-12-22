# Outline and links

A heading callout is written `## [!tip] My title`. The `[!tip]` is part of the heading's
text. So Obsidian shows it in every place that lists headings. The plugin cleans those
places: it hides the `[!tip]` and shows the callout's icon instead.

| Place | Obsidian shows | After cleaning |
| --- | --- | --- |
| Outline | `!tip My title` | icon, `My title` |
| Links in reading view | `[!tip] My title` | icon, `My title` |
| Links in Live Preview | `[!tip] My title` | icon, `My title` |
| The list after `[[#` | `[!tip] My title` | icon, `My title` |

If the heading has no title, the callout's name is shown.

Links in reading view and Live Preview are done by the pages before this one. The
other two have their own code.

## The outline

`OutlineDecorator` watches the outline with a `MutationObserver` and changes the text of
the rows. Obsidian has no API for this.

- The original text is kept on the row. When the user turns the plugin off, the outline
  looks as before.
- The outline drops the brackets. A row `!tip My title` can come from `## [!tip] My
  title`, or from a heading that the user really wrote as `## !tip My title`. So the
  code compares it with the headings in Obsidian's cache.

## The link list

`LinkSuggestDecorator` changes the list that Obsidian opens after `[[#`. It wraps two of
its functions:

- `renderSuggestion`, to show a clean title.
- `selectSuggestion`, to fix one problem. For a heading without a title, Obsidian writes
  `[[#[!tip]]]`, and that link does not work well. The plugin adds a name to it:
  `[[#[!tip]|Tip]]`.

This happens once, when the workspace is ready. If Obsidian changes its insides, the
plugin finds nothing to wrap and the list stays as it was.

> [!TIP]
> These places use `parseOutlineHeadingText`, `findWikilinkCalloutRefs` and
> `parseHeadingRefDisplayText` from `calloutTokens.ts`. If you add another place, use
> the one that fits its text.

## Jumping to a callout

The sidebar lists (see [Finding callouts](31-finding-callouts.md)) can jump to a
callout in a note. `revealCalloutInEditor` scrolls to it and lights it up for a moment.

It does not move the cursor. The cursor inside a callout would turn it into raw text.
If a folded section hides the callout, that section opens.

The length of the light is written in two files: `FLASH_MS` in `calloutFlash.ts`, and
the three `cs-callout-flash-…` animations in `styles.css` (ring, glow and tint). Change
all of them together.

## Where the code is

| File | What it does |
| --- | --- |
| `src/outline/OutlineDecorator.ts` | Cleans the outline |
| `src/editor/LinkSuggestDecorator.ts` | Cleans the link list |
| `src/editor/calloutFlash.ts` | Scrolls to a callout and lights it up |
| `src/editor/calloutExtent.ts` | Finds where a callout starts and ends |
