# Painting icons, and PDF export

CSS alone cannot draw every icon. Some need real elements in the page. This page
explains when that happens and what changes in a PDF.

## Two ways to show an icon

**A Lucide icon** has a name that Obsidian knows. The plugin writes
`--callout-icon: lucide-flame`, and Obsidian draws it.

**For any other icon**, CSS hides the icon Obsidian drew and shows another one in
`.callout-icon::after`:

| Icon | How it is drawn |
| --- | --- |
| From a downloaded library, or a one-color image | A CSS mask, filled with the callout's color |
| An image with its own colors | A background image |
| An emoji | Text |

`iconOverrides.ts` writes these rules. They apply on screen only.

## `paintIcons()`

After every pass, `paintIcons()` goes over the callouts on the page and does what
CSS cannot:

- It redraws the icons of heading and inline callouts, which are real elements.
- It puts a hidden copy of the icon in each callout, for printing.
- It gives an unknown callout the fallback's icon.
- It gives a theme's callout its own icon back, if the plugin painted it before.

It does not touch heading and inline callouts in Live Preview. CodeMirror owns
them and builds them again when needed.

To paint one element, for example a preview you just built, pass it:

```ts
plugin.cssInjector.paintIcons(previewEl);
```

An icon that is already right is skipped, so calling this often is cheap.

## PDF export

On a computer, Obsidian builds the note again in a hidden window and prints that
window. The plugin adds its stylesheet there, as in any other window. Still, some
things do not print well, so they are done in another way:

- **Icons.** A CSS mask is not reliable in print. The hidden copy of the icon
  (`.cs-export-icon`) is a normal picture with its color written on it. The screen
  hides it, and print shows it.
- **Background gradients** are painted again, on a `::before` layer that only
  print uses.
- **Title gradients.** On screen, one gradient is clipped to the text. In print,
  each letter gets its own color. This is done last, after the heading and inline callouts are
  drawn: a title that is cut into letters no longer has the text `[!tip]` in it to find.

The hidden icon and the letters get their final color in advance, including a
color from [a word after the pipe](11-unknown-callouts-and-metadata-colors.md).

On a phone, Obsidian copies the page as HTML and prints the copy. The copy
includes `<style>` elements but not adopted stylesheets. So only what is written on
the elements themselves reaches the PDF: the icons and the letters of a title.

> [!TIP]
> When you change how a callout looks, look at a PDF too. A change that works on screen can be
> missing there. The story `pdfExport` makes a real PDF and compares the color and the icon of
> every callout in it with the screen.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/CSSInjector.ts` | `paintIcons()` and the print rules |
| `src/manager/css/iconOverrides.ts` | The CSS that replaces Obsidian's icon |
| `src/manager/css/calloutIconProp.ts` | The value of `--callout-icon` |
| `src/manager/css/fallbackIcon.ts`, `coreIcon.ts` | Icons of unknown callouts and of theme callouts |
| `src/reading/gradientTitleText.ts` | One color per letter |
| `src/icons/iconPaintMemo.ts` | Remembers which icons are already right |
