---
name: callout-look-change
description: >-
    The checklist for any change in how a callout LOOKS: a style option, a
    metadata word, an icon rule, spacing, a border, a background, anything
    that adds or edits generated CSS or token DOM. Lists every place a
    callout is drawn (three roles, Live Preview and Reading view, PDF,
    canvas, Outline, Publish, Quartz, Digital Garden, CSS for other apps,
    Share Note, previews), what each one cannot do, which file owns it and
    which test or story proves it. Use before designing such a change, and
    again before calling it finished.
---

# Changing how a callout looks

One look is drawn by several independent renderers. The change you see in Reading view reaches some of the others for free, some only after an edit, and some never. Go over this list twice: when you design the change, because it can rule a design out, and before you say it is done.

## 1. Decide it for all three roles first

Write a small table, one row per state, one column per role (`regular`, `heading`, `inline`), before any code. For each cell answer:

- What if the callout has **no icon**? An emoji? A picture? An icon at another size or offset?
- What if it has **no title**, only a title, or inline text in `{…}`?
- **Foldable**, open and closed. **Nested** in another callout: a descendant selector paints the inner one too, so match children (`> .callout-title`) or reset. See `callout-color-nesting`.
- **Hebrew and Arabic.** Use logical properties (`margin-inline-start`). The direction of a callout is that of its title, and not of the page.
- A long title that **wraps**, and a narrow screen.
- Can the result be **empty**, or impossible to click? Then it needs a fallback, and the fallback belongs in the docs.

## 2. Who owns the callout

- Never write a rule for plain `.callout`. Callouts of the theme, and built-in ones nobody changed, are not ours (`shouldRenderToken()`, `themeOwned`).
- What the user chose wins, then their snippet, then the theme, then Obsidian. A value nobody chose is left out, not written as a default.
- `!important` only in the generated rules for block callouts, never in `styles.css`. For strength repeat a class. Read `docs/internals-docs/09-css-cascade.md`.
- Do not copy a number of Obsidian's. 1.13 and 1.16 differ: the corners, and the indent of the content (`--callout-content-indent`, only in 1.16). **Align content with title** has three states: on, off, and not chosen.

## 3. Where it has to be seen

| Place | What is special there | Code | Proof |
| --- | --- | --- | --- |
| Reading view | Obsidian builds the block, we paint heading and inline once. A new stylesheet redraws nothing. | `reading/calloutPostProcessor.ts` | stories `globalStyle`, `layoutWords` |
| Live Preview | A token is a CodeMirror widget, and the title is not inside it. A space after `]` is text of the note. Raw text shows while the cursor is on the line. | `editor/livepreview/` | the same stories: read **both** views |
| Block in Live Preview | Obsidian's widget. A click edits it, except on the icon and the fold arrow. | | story `livePreview` |
| Pop-out window | It has its own stylesheet and `document`. Register listeners through `watchWindowDocuments`. | `css/documentSheets.ts` | story `popOutWindow` |
| Phone | No hover. Wider touch targets. | | run the story on `phone` |
| Dark mode | `.theme-dark` is on `<body>`, never inside a callout. | | unit test, and a look |
| PDF from a computer | Masks and gradients are painted another way. `:hover`, tooltips and folding are gone. | `10-icon-painting-and-pdf-export.md` | story `pdfExport` |
| PDF from a phone | Our stylesheet does not get there, only inline styles. | | say it in the guide |
| Outline, links, Find callouts, Bookmarks | They read the **text**. Hiding something in the note must not hide it here. | `outline/`, `usage/` | stories `outlineAndLinks`, `findCallouts` |
| Previews in the settings | Drawn with `PREVIEW` IDs, in Obsidian's own editor. An option needs to show here while it is dragged. | `css/PreviewLayer.ts`, `12-previews.md` | story `calloutEditor` |
| The `\|` menu | If the look has a word: a row, an icon and a line of help, only where it does something. | `editor/metadataSuggestions.ts` | story `autocomplete` |
| Share Note | Copies the page. Constructed stylesheets are written for it separately. | `css/shareNoteCSS.ts` | unit test |
| A theme that draws callouts | It may have its own layout (grid, stripes, a moved icon). AnuPpuccin gives the callout no padding and pads its title and content instead (`--callout-title-padding`), so a text that you move to "the edge" touches the border. | `13-theme-callouts.md` | story `themes` |

## 4. Outside the vault

| Place | What it cannot do | Code |
| --- | --- | --- |
| All three sites | No theme, no Obsidian code, no tooltip of ours. Nothing `!important`, so the owner of the site can still change it. Block callouts are drawn by the site, and get CSS only. | `css/webBlockCSS.ts`, `web/core.ts` |
| Obsidian Publish | `publish.js` runs only on a custom domain. `publish.css` works everywhere. | `web/browser.ts` |
| Digital Garden | Obsidian's old block layout. Colors are three numbers. The site's own script adds `.callout-icon` after the page loads, and an empty `<p>` can stand before the content. | `web/static/garden.ts` |
| Quartz | Its own block layout: grid, `.callout-icon` with a mask, its own fold icon, and a closed callout is cut **by height**, not hidden. Colors are `--color`, `--border`, `--bg`. | `web/static/quartz.ts` |
| CSS for other apps | There is no callout element at all: a link, a heading and a quote. CSS sees no text and cannot fold. What depends on the text goes into the address, so the **copy of the note** changes too. | `manager/otherApps/` |

- DOM made in `web/core.ts` needs its functions in `liteDom.ts`, and may not import from Obsidian.
- Our site plugins (`Callout-Studio/quartz`, `Callout-Studio/digital-garden`) are repositories of their own. CSS travels in the user's note and needs no release there. A change in `src/web/core.ts` does. Say it in your report, and do not publish by yourself.
- An import or a backup from an older version may not have the new field. See `docs/internals-docs/49-extending.md`.

**See a site without building one:** take the CSS that the plugin generates, the callout stylesheet from the service's own repository, and the HTML that it makes of a callout. Put them in one page, and look at it in a browser. A unit test of the string does not show an overlap.

## 5. Prove it

1. Write the failing unit test first, for the CSS text or the DOM.
2. Extend a story in `e2e/stories/` when the result depends on Obsidian. Read what is really **drawn** (positions, sizes, visible text), in Reading view and in Live Preview. `e2e/support/layout.ts` writes a callout down as one line, such as `◆ Title ›`.
3. Run it in the oldest and the newest version, on a computer and on the phone interface.
4. Break the rule on purpose once, and see the test fail.
5. **Look at a picture** of every state, light and dark, left to right and right to left. Many mistakes are a few pixels: a leftover gap, an icon that is not at the height of the first line, an arrow over the text.
6. Look at it under a few popular themes too, such as Minimal, ITS, Border and AnuPpuccin. `installTheme()` in `e2e/support/themes.ts` takes their `theme.css`.
7. Run all the stories before you open the pull request. A look has effects in places you did not think of.

## 6. Write it down

- User guide: the page of the feature, and every page that has a limit in section 3 or 4: 13 (metadata), 14 (other apps), 16 (websites), 06 (global style), 19 (themes).
- Internal docs: the page of the module, and `08-css-generation.md` when the stylesheet has a new part.
- Pictures of the guide that show the old look: `docs/internals-docs/46-build-and-test.md`, *Pictures*.
- **This list**, when you find a place that it does not have.
