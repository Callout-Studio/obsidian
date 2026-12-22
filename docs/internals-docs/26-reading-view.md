# Reading view

In reading view Obsidian turns the note into HTML. The plugin then changes that HTML.
It does so in a *Markdown post-processor*: a function Obsidian calls for each block
it has drawn. The same function runs for hover previews, embeds, canvas cards and
PDF export.

## The order

`main.ts` registers two post-processors, in this order:

1. `cssInjector.paintIcons` puts the right icon in each block callout.
2. `createCalloutReadingPostProcessor` draws the heading callouts, pills and links.

For each block, the second one does this:

1. Stop early if nothing here can be a callout.
2. If the block is a heading callout, restyle the `<h1>`–`<h6>` element. It is changed
   in place and not replaced, so Obsidian's own fold arrow keeps working.
3. Clean links to heading callouts.
4. Draw pills with text, then the other pills.

## Heading callouts

The post-processor reads the note's source line to be sure this is a heading callout.
In an embed or an export the source may not be known. Then the drawn text decides.

A heading callout has the same HTML as any other heading, plus a class and an icon. So
links to it, the outline and the table of contents work as before.

## Pills

Pills are found in the text of the HTML. These places are skipped: code, math, links
and callout titles.

A pill with text can hold links or bold text. Obsidian has already drawn those. The
plugin moves the drawn elements into the pill, so links keep working.

### Escaped callouts

`\[!tip]` must stay plain text. But in the HTML the backslash is already gone. So when
the source has a `\[!`, `inlineEscapePlan.ts` matches the source to the HTML, one by
one. If the numbers do not match, no pill is drawn in that block. A missing pill is
better than a wrong one.

## Links to heading callouts

A link like `[[Note#[!tip] Title]]` shows the raw `[!tip]`. The post-processor removes
it and adds the callout's icon.

A heading without a title has a second problem. Its link ends in `]]]`
(`[[Note#[!tip]]]`), and Obsidian cuts it one bracket too early, so the link does not
work. The post-processor repairs that, except in the title of a block callout.

See [Outline and links](30-outline-and-links.md).

## Keeping open notes up to date

Obsidian draws a note once and keeps the HTML. When a callout changes, open notes must
be told.

| Function | What it does | Use it when |
| --- | --- | --- |
| `refreshCallouts` | Writes the CSS and redraws the editors. It redraws a reading view only if the note has a callout whose ID, aliases, **Hide icon** switch or owner (plugin or theme) changed, or an unknown callout when the default fallback changed. | A callout changed |
| `refreshRenderModes` | Redraws the editors and every reading view | A role was turned on or off |

Colors and sizes come from CSS, so they need no redraw. That is why the first function
is usually enough.

## Colored titles in PDF

A gradient title is a CSS background that shows only through the letters. The PDF
printer cannot do this and prints a colored block instead. So `gradientTitleText.ts`
puts each letter in its own `<span>` with its own color. On screen the spans do
nothing. A print rule in `styles.css` uses their colors.

## Where the code is

| File | What it does |
| --- | --- |
| `src/reading/calloutPostProcessor.ts` | The post-processor |
| `src/reading/inlineEscapePlan.ts` | Finds the escaped ones |
| `src/reading/gradientTitleText.ts` | Letter colors for PDF |
| `src/editor/renderRefresh.ts` | The two refresh functions |
