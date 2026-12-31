# Callout metadata

Obsidian lets you add words after a pipe inside a callout's brackets: `[!note|wide]`. These words are called **metadata**.

They change one callout without changing its type. Callout Studio reads them for two things: its **color**, and [which parts of it show](#hide-the-title-or-the-icon). Your theme and other plugins can read the same words for their own features.

## Color one callout

Write a color after the pipe. Only that callout takes it.

```md preview
> [!mark|pink] Sequence break
> ...

> [!mark|purple] Page break
> ...
```

All three formats work the same way:

```md preview
## [!mark|pink] A pink heading callout

A pink [!mark|pink] inline callout, and one [!mark|pink]{with its own text}.
```

The callout takes the whole color, background included. Its icon and title text stay its own.

<details>
<summary>What exactly the color replaces</summary>

The accent, background and gradient all come from the color. If the color has no gradient, a gradient on the callout's type is cleared, and so is a gradient title.

The text takes the color's text color if it has one, and your theme's text color otherwise.

</details>

For callouts your theme draws, see [When your theme draws the callout](#when-your-theme-draws-the-callout).

### Which words are colors

| Words | What they are |
| --- | --- |
| `blue`, `cyan`, `green`, `orange`, `red`, `purple`, `gray` | Obsidian's callout colors |
| `coral`, `yellow`, `teal`, `sky`, `indigo`, `grape`, `plum`, `pink`, `brown` | Callout Studio's color presets |
| `grey` | Another spelling of `gray` |
| Your saved palettes | Their name in lowercase, with dashes for spaces |

The words are always in English, whatever your interface language. Capital letters don't matter: `PINK` works like `pink`.

### Your palettes as words

A palette called **Comic Red** is written `comic-red`. The palette editor shows each palette's word under its name.

Your notes follow the palette right away: a new word works once you save, an edit repaints every use, and a deleted palette's word stops coloring.

<details>
<summary>When two palettes or names collide</summary>

A palette called **Hide title**, **Hide icon** or **End icon** has no word, because those words already mean something else.

**Save** is dimmed when two palettes would get the same word. Two older palettes, such as **Note dark** and **Note (dark)**, may already share one: they still save, and only one answers.

A saved palette named like a built-in color takes that word over. A **Pink** palette from before the Pink preset keeps `pink`.

Only the capitals A to Z are ignored. A palette called **Émeraude** is written `émeraude`, and `Émeraude` doesn't find it.

</details>

### Removing the color

Delete the word, and the callout goes back to its own color. A pipe with nothing after it, `[!mark|]`, does nothing.

## Hide the title or the icon

Three words change how one callout is laid out. They work in all three formats:

| Word | Block | Heading | Inline |
| --- | --- | --- | --- |
| `hide-title` | The icon beside the text | A bar with only the icon | Only the icon |
| `hide-icon` | The title without an icon | The title without an icon | Only the name |
| `end-icon` | The icon at the end of the title's line | The icon at the far end of the bar | The icon after the name |

```md
> [!tip|hide-title] Before the exam
> Read every summary again.

## [!note|end-icon] Chapter summary

The backup is [!done|hide-title] and the report is [!done|hide-icon].
```

![A block callout with each word, a heading callout with its icon at the far end, and three inline callouts](../../assets/user-guide/metadata-layout.svg)

They go with a color, and with each other: `[!tip|pink hide-title]`.

- **`hide-title end-icon`** leaves only the icon, on the other side of the text.
- **`hide-title hide-icon`** makes a block callout a plain colored box with only its text.
- In a **heading or inline** callout, `hide-title hide-icon` hides only the icon. The title, or the name, stays. Otherwise nothing would be left of it.

An inline callout with [its own text](01-the-three-callout-types.md) follows the same rules: in `[!done|hide-title]{since Monday}` the text is hidden too.

### The title is hidden, not gone

It stays in your note. Point at the icon to read it. A screen reader reads it as usual, and the Outline and links to a heading still show it. In Live Preview, put the cursor on the callout to see all of it.

It keeps showing where hiding it would leave too little:

- A callout that is set to have **no icon**. In a heading or inline callout, `hide-title` does nothing then.
- A block callout with **nothing under its title**.

### Callouts that fold

Without its title, a closed callout shows the first line of its text, cut with "…". Click the icon or the arrow to open and close it.

If the text starts with a picture, a table, code or a display formula, there is no line to show. That callout keeps its title.

### Where the text starts

With any of the three words, the text starts at the edge of the callout, or right beside the icon. **Align content with title** makes no difference to that callout.

## Several words in a row

Separate words with spaces or pipes, in any order. For Callout Studio these are the same:

```md
> [!mark|pink wide]
> [!mark|pink|wide]
> [!mark|wide | pink]
```

Words it doesn't know are left for your theme or another plugin.

### Themes can be pickier

Each theme reads its words its own way:

- **Spaces only**, as in `[!note|pink wide]`: ITS Theme (and themes built on it, such as Cyber Glow), Dune, Ribbons and Sanctum.
- **Spaces or pipes:** flexcyon, Blue Topaz, Notation 2, Elegance and Willemstad.

Some words work only alone, first or last, such as MagicUser's sizes and Ebullientworks' `left` and `right`.

The menu knows these rules. It offers a word only where it works, and says what it needs.

A no-break space (Option+Space on a Mac) does not separate words.

## Typing metadata from the menu

### From the callout menu

In the menu that opens after `[!`:

- **Enter** writes the callout and moves on.
- **Tab** writes the ID and leaves the cursor before the `]`.
- **|** completes a half-typed ID, adds the pipe and opens the metadata menu.

Neither **Tab** nor **|** adds or rewrites the `]`.

### The metadata menu

![The menu after the pipe, listing colors with their color circles](../../assets/user-guide/metadata-menu.svg)

It lists, in this order:

1. Colors: your palettes, Obsidian's colors and the presets.
2. Layout: [`end-icon`, `hide-icon` and `hide-title`](#hide-the-title-or-the-icon). You only see the ones that would change this callout.
3. [Your own words](#your-own-words).
4. Words your theme and CSS snippets react to.

Type to filter. You don't need dashes: `comic red` finds `comic-red`.

![After a color, the menu opens on the Layout group: end-icon, hide-icon and hide-title](../../assets/user-guide/metadata-menu-layout.svg)

The line at the bottom says what the highlighted word does or needs, such as spaces around it.

- **Tab** writes the word and stays inside the brackets.
- **Enter** writes the word and finishes the callout.
- **Done** finishes without adding a word. It is offered after a space or a pipe.
- **Use "…"** keeps a word that isn't on the list.

### Replacing a color

Once there is a color, picking another one replaces it. The colors move below the other words, and the bottom line says **Replaces …**.

![With pink already written, the menu says that picking brown replaces pink](../../assets/user-guide/metadata-menu-replace.svg)

## Metadata settings

Open **Settings → Callout Studio**, then **Autocomplete and metadata** under **Editor**.

![The Autocomplete and metadata page, with the Metadata box](../../assets/user-guide/settings-autocomplete.svg)

- **Metadata colors:** turns metadata colors on or off. Your notes don't change.
- **Metadata autocomplete:** turns the menu after `|` on or off, apart from the menu after `[!`.
- **Include your theme's words:** shows your theme's words in the menu.
- **Your words:** your own additions to the menu.

**Include your theme's words** appears only when your theme has some, or while it is off. Words from your own CSS snippets always show.

### Your own words

Add words you want the menu to offer, such as Callout Metadata's `50` or `center`, or words your own CSS uses.

Type a word and press **Enter**. A space or a pipe also ends a word, so you can paste several. To remove one, click its **×**, or select it and press **Backspace**.

Your words appear under **Your words** and can go anywhere in the metadata. They only appear in the menu: they style nothing by themselves.

## Two colors in one callout

Write one color. If there are two, their order doesn't matter:

- A saved palette wins over a built-in color.
- Obsidian's colors win over the presets.

## When your theme uses the same word

Some themes react to color words too: Dune reads `red`, `blue`, `green` and `gray`, and Notation 2 and Blue Topaz read `pink` and others.

Then both color the callout, and the theme may win the background. The menu says **Your theme also styles this word**. Plugins such as Callout Metadata color these callouts too.

A word that **your own CSS snippet** styles is left to the snippet, even a palette's word. The same goes for `hide-title`, `hide-icon` and `end-icon`.

## When your theme draws the callout

Some themes draw Obsidian's callouts themselves. Lumines draws all thirteen, and Callout Studio leaves their look alone. See [Theme integration](19-theme-integration.md).

A color you write after `|` is different: you asked for it on that one callout. A block callout such as `[!note|red]` takes it anyway, including the frame, title and icon.

`hide-title`, `hide-icon` and `end-icon` work on it too.

Limits:

- A theme with an unusual design, such as a stripe made from a shadow, may keep some of its own color.
- Heading and inline callouts of a type your theme draws stay plain text, so the menu offers no colors and no layout words for them.

## Renaming or deleting a palette

Renaming a palette changes its word. If your notes use the old word, **Save** first opens **Update your notes?**:

- **Leave them as they are** (chosen at first): your notes don't change, and those callouts go back to their own color.
- **Change them to** the new word: rewrites only that word, with **Undo**.

**Cancel** returns to the palette editor with nothing saved.

It doesn't ask when the old word means something else too, such as the built-in `pink` or a word your theme styles. Those notes stay and take that meaning.

Deleting a palette never changes your notes. Callouts that name it go back to their own color, or to a built-in color of the same name.

## Where it works

Colors and layout words work in Reading view, Live Preview and PDF exports.

- The [CSS for other apps](14-import-export-and-sharing.md#show-a-note-in-another-app) includes them.
- A [website you set up](16-publish-to-the-web.md) shows them in all three formats.

A few places show a layout word in their own way:

- **On Quartz**, a block callout that folds keeps its title. Quartz has no first line to show when it is closed.
- **On Digital Garden**, start the text of a `hide-title` callout right under its first line. With an empty `>` line between them, the text starts a little below the icon.
- **On a website**, pointing at the icon shows the title of heading and inline callouts, and not of block callouts.
- **In another app**, nothing folds, and nothing shows when you point at the icon.
- **In a PDF from a phone or tablet**, callouts keep their title and their icon in the usual place.

They need iOS 16.5 or later on iPhone and iPad, and an up-to-date Obsidian installer on a computer. On older ones, callouts keep their own colors and layout.
