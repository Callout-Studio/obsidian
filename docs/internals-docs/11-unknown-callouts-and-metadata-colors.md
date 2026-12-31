# Unknown callouts, and words after the pipe

Two parts of the stylesheet are not about one callout the user defined: the style
of callouts nobody defined, and the words after the pipe inside a note: colors, and
three words that lay out a callout.

## Unknown callouts

A user can type `> [!anything]`. If no callout has this ID, it gets the look of
the **fallback callout**. The user picks which one in the settings, and `note` is
the default.

The rule matches every callout except the known IDs:

```css
.callout:not(:where([data-callout="note"], [data-callout="tip"], …)) { … }
```

It is weak on purpose, so that a user's own snippet for that ID always wins over it:

- it has no `!important`
- `:where()` adds nothing to its strength, however long the list is

If the theme draws the fallback callout, there is no fallback rule at all.

### Its icon

Obsidian reads `--callout-icon` once, when it builds the callout. So the plugin has
to draw the right icon afterwards. But it may do that only if its own fallback rule
is the one that won, and not a snippet.

It finds out with a marker. When the fallback's icon is not a Lucide icon, the rule
sets `--callout-icon` to a made-up name that nothing else uses. If the browser
reports that name, our rule won, and `fallbackIcon.ts` draws the icon.

### Heading and inline callouts

An unknown heading or inline callout is an element of the plugin's own. It gets the
class `cs-unknown`, and the fallback's colors come through that class. It shows the
ID exactly as the user typed it.

## Colors after the pipe

`> [!note|purple]` draws one note in purple. The part after the pipe is called
**metadata**. `utils/metadataWords.ts` finds the words in it, and
`utils/calloutMetadata.ts` knows which ones are colors.

**Words.** Spaces and pipes both separate words. `[!note|purple wide]` and
`[!note|purple|wide]` have the same two words.

**Which words are colors.**

- The built-in colors: `blue`, `purple`, `pink`, `grape` and so on. `grey` works
  like `gray`.
- The user's saved palettes, by name. A palette called *Deep Sea* is `deep-sea`.

These words are the same in every interface language.

**Two colors in one callout.** A saved palette wins over Obsidian's colors, and
those win over the plugin's extra colors. The order in the note does not matter,
because CSS cannot see it.

**Other words** are left alone. They may belong to the theme or to another plugin.
If one of the user's snippets already styles a word, the plugin does not use that
word as a color, even if a palette has the same name.

### The rule

There is one rule per word, for all callouts:

```css
.callout[data-callout]:is(
	[data-callout-metadata~="deep-sea" i],
	[data-callout-metadata^="deep-sea|" i],
	…
) { … }
```

It is a little stronger than the callout's own rule, so it wins. It also works on a
theme's callouts: a color the user typed is a clear request.

The same list of words is used by the stylesheet, the PDF export, the reading view
and the menu that opens after typing `|`. All of them ask
`cssInjector.metadataColorEntries()`, so they always agree.

The whole feature has a switch in the settings, `metadataColors.enabled`.

## Layout words

`hide-title`, `hide-icon` and `end-icon` change where the parts of one callout are. What
each does in the three roles is a table at the top of `css/layoutWordsCSS.ts`. The names are
not free: no community theme uses them, and none contains `left` or `right`, which some
snippets look for anywhere in the metadata.

They are pure CSS on the same attribute, like the colors, and for the same reason: the rules
also work on a website. `cssInjector.layoutWords()` says which of them are ours. A word that
the user's own snippet styles is not. A theme's block callouts take the words, because the
user typed them. There is no switch: a word acts because somebody wrote it.

**A heading and an inline callout always keep the icon or the title.** In inline,
`hide-title hide-icon` keeps the name, or the text in `{…}`. The same happens when the type
itself has no icon. Otherwise an empty mark would be left, with nothing to point at.

**No indent is left.** In a block callout with any of the three words, the text starts at the
edge, or right beside the icon. That means undoing two things: Obsidian's own indent, since
1.16, and the padding of **Align content with title**. `ownIndentCSS()` does the first. See
[Where the text starts](08-css-generation.md#where-the-text-starts). What a theme pads the content
with stays (`NO_INDENT`).

**A hidden title is still there.** It is clipped, not `display: none`, so a screen reader reads
it. `ui/hiddenTitleTooltip.ts` gives the icon a tooltip with it. It asks the browser whether
the title is clipped, so it knows nothing about the words themselves.

**A closed callout without a title** shows the first line of its content. Obsidian hides the
content on the element itself (`display: none`), so the rule needs `!important`, on a website
too. When the content starts with a picture, a table, code or a formula, the title stays. That
is one `:has()` condition, `firstLineConditions()`.

**In Live Preview** the space after `[!note]` is part of the token when no icon comes before the
title. Otherwise it would push the title in. (`calloutViewPlugin.ts`)

**The menu** offers only words that would change something: `usefulLayoutWords()`.

A palette called *Hide icon* gets no word, because `paletteMetadataKey()` refuses the three.

Where the words end up outside the vault:

| Place | How |
| --- | --- |
| Publish, Digital Garden | The same rules, without the ones for the editor |
| Quartz | The same, but a callout that folds keeps its title. Quartz closes a callout by the height of its parts, so there is no first line to show. |
| Heading and inline callouts on a site | The same rules. `web/core.ts` writes the hidden title into `title`. |
| Other apps | Rules of their own, `otherApps/layoutRules.ts`. See [CSS for other apps](42-css-snippet-export.md). |
| A PDF from a phone | Nothing. The generated stylesheet [does not get there](10-icon-painting-and-pdf-export.md#pdf-export). |

> [!TIP]
> Change these rules only with the story `layoutWords` in front of you. It has a table of every
> word in every role, and it runs in Obsidian 1.13 and in the newest one.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/css/fallbackCSS.ts`, `fallbackTokenCSS.ts` | The fallback's rules |
| `src/manager/css/fallbackIcon.ts` | The fallback's icon |
| `src/utils/metadataWords.ts` | The words after the pipe |
| `src/utils/calloutMetadata.ts` | Which ones are colors |
| `src/manager/css/metadataColorCSS.ts` | The rules for the colors |
| `src/utils/metadataLayout.ts` | The layout words, and when each one is useful |
| `src/manager/css/layoutWordsCSS.ts` | The rules for them |
| `src/ui/hiddenTitleTooltip.ts` | The hidden title over the icon |
