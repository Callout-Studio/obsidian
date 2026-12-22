# Unknown callouts, and colors after the pipe

Two parts of the stylesheet are not about one callout the user defined: the style
of callouts nobody defined, and colors written inside a note.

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
**metadata**. `utils/calloutMetadata.ts` reads it.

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

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/css/fallbackCSS.ts`, `fallbackTokenCSS.ts` | The fallback's rules |
| `src/manager/css/fallbackIcon.ts` | The fallback's icon |
| `src/utils/calloutMetadata.ts` | Words, and which ones are colors |
| `src/manager/css/metadataColorCSS.ts` | The rules for those words |
