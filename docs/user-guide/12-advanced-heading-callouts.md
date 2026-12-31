# Advanced heading callouts

A heading callout is still a real heading. It works with the Outline, with links and with table-of-contents plugins.

## Outline

In Obsidian's Outline, the heading appears at its normal level. The `[!type]` token is hidden, and the title keeps the callout's icon and color. A title that [`hide-title`](13-callout-metadata.md#hide-the-title-or-the-icon) hides in the note still shows here.

![Heading callouts in a note and in the Outline, with their icons and colors](../../assets/user-guide/heading-outline.svg)

## Internal links

Type `[[#` and search for the heading. The suggestions show the clean title.

The finished link shows the callout's icon and color.

![Heading suggestions and finished links, with the callout icons](../../assets/user-guide/heading-links.svg)

### Headings without a title

A heading such as `## [!example]` uses the callout's name as the link text. Picking it writes `[[#[!example]|Example]]`.

Written with an alias, it uses the alias: `[[#[!hint]|Hint]]`.

A link with your own text, such as `[[#[!example] Setup|see the setup]]`, shows the icon too.

## Tables of contents

Heading callouts work with the community plugins **Table of Contents** and **Automatic Table Of Contents**.

A normal link at the start of a heading, such as `# [some link](https://example.com)`, is not a callout and stays as it is.
