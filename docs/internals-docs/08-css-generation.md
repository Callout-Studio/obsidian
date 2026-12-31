# CSS generation

Obsidian draws a callout from two CSS values, a color and an icon. So most of what
the plugin does is write a stylesheet. `CSSInjector` builds all of it from the
registry, every time something changes.

## The main idea

```
registry changes → inject() → build the text → is it different? → update every window
```

`cssInjector.inject()` always builds the whole stylesheet. It is one string. If it is the
same as before, the sheets are not touched and no event is sent. That comparison matters:
a new stylesheet makes the browser style every note again, and makes Obsidian refresh
every open editor. The icons, and the callouts in open editors, are checked again every
time.

> [!IMPORTANT]
> Never write CSS from anywhere else. Change the registry, and the stylesheet
> follows.

## One sheet per window

The CSS is not in a `<style>` element. Each window has its own constructed
stylesheet in `document.adoptedStyleSheets`, and all of them hold the same text.
`DocumentSheets` creates and updates them.

- **They come last.** The browser reads these sheets after every `<style>` and
  `<link>`. When two rules are equally strong, the plugin's rule wins.
- **Each window needs its own.** A sheet made in one window cannot be used in
  another. That includes pop-out windows, the settings window and the window that
  exports a PDF.
- **They are easy to miss.** `document.styleSheets` does not list them. A plugin
  that shares a note by copying the page's styles does not find them.
- **Old iPhones do not have them.** Before iOS 16.4 callouts look the way Obsidian
  draws them.

## What is in the stylesheet

In this order:

1. The global style: borders, corners, width and spacing for all callouts.
2. A few rules for the icons the plugin puts in the page: the copy for print, and the
   icon of an unknown callout.
3. One block for each callout.
4. The fallback, for [callouts nobody defined](11-unknown-callouts-and-metadata-colors.md).
5. Colors from words after the pipe, such as `[!note|purple]`.
6. The [layout words](11-unknown-callouts-and-metadata-colors.md#layout-words), such as
   `[!note|hide-icon]`.
7. Rules for the Share Note plugin, only when it is on.

## One callout

`generateCalloutCSS(def)` writes the rules for one callout. For a callout that
belongs to the theme it writes nothing. For a callout named `recipe`, with an
orange color and a background, it writes this:

```css
.callout[data-callout="recipe"] {
	--callout-color: #e67828 !important;
	--cs-accent: #e67828 !important;
	--cs-color-rgb: 230, 120, 40 !important;
	--callout-icon: lucide-pencil !important;
	background-color: color-mix(in oklch, #e78337 17%, transparent) !important;
}
```

When needed, more rules follow:

- the same rule for dark mode, if something is different there
- the color of the text inside
- the icon itself, if Obsidian cannot draw it from its name
- the icon's size and position
- [how far the text is indented](#where-the-text-starts), if the callout has no icon or a
  wide picture
- a gradient in the title
- colors for heading and inline callouts
- a copy of the block rules for every other ID of the callout

### Colors in the variables

| Variable | What it holds |
| --- | --- |
| `--callout-color` | Obsidian's own variable. Written the way the active theme expects it. |
| `--cs-accent` | The same color, always as a full color. The plugin's own rules use it. |
| `--cs-accent-theme` | Only when a built-in callout follows a theme variable. |
| `--cs-color-rgb` | The color as three numbers. Kept for old snippets. |

A built-in callout that the user did not change gets no `--callout-color`. Then the
theme's own color for it still shows.

### Backgrounds are see-through

A background is written as a color with transparency. Only a color that is too strong
for that is written as a solid color. On the page it looks like the color the user
picked, and a callout inside another callout still stands out from it. See [Colors and
palettes](16-color-system.md).

If the user did not pick a background, the plugin writes none. Obsidian then makes
one from `--callout-color`.

### Where the text starts

Since version 1.16, Obsidian starts the text of a callout under its title. It indents every
text by the width of a normal icon. So the plugin adds something only where the title starts
in another place: in a callout without an icon, and in one with a wide picture.

It does not write a padding. It sets `--callout-content-indent`, the variable that Obsidian
reads for this. So nothing moves in an older Obsidian, and a theme that indents the text in
its own way still wins. A callout inside this one gets the old value back.

When the user turns **Align content with title** on or off, the plugin does write the padding,
with `!important`. All of this is in `css/alignmentCSS.ts`.

## Your own elements

Heading and inline callouts are elements the plugin creates. Their classes start with
`cs-`, and no theme styles them. Rules for them do not use `!important`, so a snippet
can change them easily. There are two exceptions: the size and position of the icon, and
the color of a heading's fold arrow.

## Writing a rule

- Build selectors with the helpers in `utils/calloutSelector.ts`. An ID can hold
  spaces, quotes and other characters that would break a selector.
- For a callout block, match the ID **as Obsidian writes it** in the attribute:
  lower case, with dashes instead of spaces.
- For your own elements, match the ID as the plugin saves it.
- Never write a rule for plain `.callout`. It would also match the theme's
  callouts. The global style lists the plugin's own IDs for this reason.

## The first moment after launch

Reading the settings takes a moment, and notes are already visible. So the plugin
keeps the last stylesheet in `localStorage`, and `injectFromCache()` shows it
before anything is loaded. Then the real one replaces it.

The copy is saved one second after the last change, and never while a preview is
open.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/CSSInjector.ts` | Builds the stylesheet |
| `src/manager/css/documentSheets.ts` | One sheet per window |
| `src/manager/css/*.ts` | One part of the CSS each |
| `src/manager/StartupStyleCache.ts` | The saved copy |
| `src/utils/calloutSelector.ts` | Safe selectors |
| `styles.css` | Fixed styles for the plugin's own interface |
