# Render roles

A callout in a note can take three forms. The code calls them **roles**.

| Role | Name in the settings | Syntax | What the reader sees |
| --- | --- | --- | --- |
| `regular` | Block callout | `> [!tip] Title` | Obsidian's own callout box |
| `heading` | Heading callout | `## [!tip] Title` | The heading as a colored bar |
| `inline` | Inline callout | `text [!tip] text` | A small pill inside the text |

Obsidian draws block callouts. The plugin only styles them. The other two are the
plugin's own: Obsidian sees plain text there, and the plugin draws over it.

An inline callout can also carry text: `[!tip]{some text}`. The pill then shows that
text and not the callout's name.

## One parser for everything

`src/editor/calloutTokens.ts` decides what counts as a callout. The editor, the
reading view, the menus, the vault scan, the web export and the copy for other apps all
ask it. So they can never disagree.

```ts
scanLineForCalloutTokens("text [!tip|red] text");
// [{ role: "inline", rawId: "tip", metadata: "red", from: 5, to: 15, … }]
```

| Line | Result |
| --- | --- |
| `> [!tip] Title` | One block callout. The rest of the line is not scanned. |
| `>  [!tip]`, `> [!tip]Title` | A pill. Obsidian allows one space before a block callout, and needs one after it. |
| `[!tip\|red]` in a table | A pill. The backslash is not part of the ID. |
| `## [!tip] Title` | One heading callout, then any pills in its title |
| `## Title [!tip]` | A pill. A heading callout must start the heading. |
| `> ## [!tip] Title` | A pill. Heading callouts do not work inside a quote. |
| `text \[!tip]` | Nothing. The backslash escapes it. |
| `[!tip](url)`, `[[Note#[!tip]]]` | Nothing. These are links. |
| `` `[!tip]` ``, `%%[!tip]%%` | Nothing. This is code or a comment. |

> [!IMPORTANT]
> Never write a new regular expression for `[!…]`. Use this parser. Every place that
> had its own pattern sooner or later gave a different answer.

The parser reads one line, and that is not enough for a quote. Obsidian draws a block
callout only on the first line of a quote. On a later line `> [!tip]` is a pill. So a caller
that has the line above says with `opensQuote` if a quote starts here:
`opensQuoteBelow(prefix, lineAbove)` in `markdownContainers.ts`. Without it, the parser takes
the line as the first one.

### Reading a whole note

One line is not enough to know if it is code, an item of a list, or part of a formula. In
`$[!tip]$`, for example, the parser finds a callout. For a whole note, use
`iterateDocumentCallouts(text)` from `documentCallouts.ts`. It skips the frontmatter, code,
comments, HTML tags and math. How it reads a note is in
[Finding callouts](31-finding-callouts.md#one-way-to-read-a-note).

### Where a token ends

- `token.to` is the end of `[!tip]`.
- `tokenEnd(token)` also includes the `{…}`, if there is one.

Code that changes an ID uses `to`. Code that draws or removes the callout uses
`tokenEnd`. If you mix them up, you either delete the user's text or leave a stray
`{…}` in the note.

## Rules for `{…}`

- The `{` must touch the `]`. With a space between them it is normal text.
- The `}` must be on the same line. Until the user types it, no pill is drawn.
- Pairs of braces inside are allowed: `[!tip]{a {b} c}`.
- A callout inside a callout's text is not supported.
- Links, bold and other Markdown inside do work.

## From token to callout

```ts
const resolved = resolveCalloutDef(registry, token.rawId);
if (!shouldRenderToken(resolved)) return; // the theme draws this one
```

`resolveCalloutDef` looks for the ID, then for an alias. If it finds nothing, it
returns the fallback callout and sets `unknown: true`.

`shouldRenderToken` is false when the theme owns the callout. Themes only style the
block form, so a pill or a heading of such a callout stays plain text.

## Shared building blocks

The two views need the same pill. They build it with the same functions, in
`renderShared.ts`:

| Function | Makes |
| --- | --- |
| `buildCalloutTokenDom` | The icon and name, for a pill, a heading or a link |
| `buildContentPillDom` | A pill with the user's text inside |
| `calloutTokenLabel` (in `utils/calloutId.ts`) | The words to show: the name, or the alias's own title |

The class names are in `tokenClasses.ts`. The main ones are `cs-inline-callout`,
`cs-heading-callout` and `cs-ref-token`. This file has no imports, because the web
export uses it too.

## Turning a role off

`headingCallouts.enabled` and `inlineCallouts.enabled` turn a role off.
`inlineCallouts.allowContent` does the same for `{…}`. These three have no switch in
the settings. They can only be changed in `data.json`, but the code must still
respect them.

## Where the code is

| File | What it does |
| --- | --- |
| `src/editor/calloutTokens.ts` | The parser |
| `src/editor/documentCallouts.ts` | Callouts of a whole note |
| `src/editor/markdownContainers.ts` | Reads the `>`, the bullets and the spaces at the start of a line |
| `src/editor/markdownExclusions.ts` | Finds code, comments and frontmatter |
| `src/editor/markdownMath.ts`, `inlineMath.ts` | Find math, for a whole note |
| `src/editor/inlineContent.ts` | The `{…}` rules |
| `src/editor/renderShared.ts` | Shared DOM building |
| `src/editor/roleIcon.ts` | Draws the icon for each role |
