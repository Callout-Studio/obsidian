# The three callout types

Every callout, built-in or your own, comes in three forms: **Block**, **Heading** and **Inline**.

You design it once. All three forms share its name, icon and color.

## Block callout

A block callout is a standalone box of information.

Start the line with `>`. Then write `!` and the callout ID inside square brackets:

```md preview
> [!example]
> Your content goes here.
```

To give it a title of its own, write it after the closing bracket:

```md preview
> [!example] My custom title
> Your content goes here.
```

Start every line of content with `>`.

## Heading callout

A heading callout turns a heading into a colored bar.

Type the usual heading marks, then the callout token, then a title if you want one:

```md preview
## [!example] My heading title
```

It is still a real heading. It stays in the Outline, and you can link to it like any other.

## Inline callout

An inline callout highlights something without breaking the paragraph. The token becomes a small colored pill:

```md preview
Remember to check the settings [!example] before you continue.
```

To write your own text inside the pill, add it in curly braces:

```md preview
Want an [!example]{inline callout}? Add `[!type]{text}` inside a sentence.
```

The `{` must touch the closing `]`.

Inside code, math or a `%%` comment, a callout stays as you typed it. The rest of the line is drawn as usual, so you can write one right after them.

Keep inline code on one line. If it goes on in the next line, Live Preview takes what comes after it for code too, and a callout there shows only in Reading view.

## Picking from the autocomplete menu

Type `[!` in any of the three positions. A menu of your callouts opens.

![The autocomplete menu offering Note while a block callout is being typed](../../assets/user-guide/formats-autocomplete.svg)

Each row shows the callout's icon, its name and its IDs. The part you typed is in bold.

Choose one with **Enter** or a click. The callout is written, and the cursor lands where you type next:

- **Block:** a new `> ` line under the header.
- **Heading:** a new line under the heading.
- **Inline:** right after the pill, on the same line.

If you only changed the type of a callout that already has a title, the cursor stays at the end of that line.

### Which title a new block callout gets

The title follows the word you typed:

- Pick **Warning** by its ID, and you get `> [!warning] Warning`.
- Type its alias `attention` and pick **Warning**, and you get `> [!attention] Attention`.

Heading callouts, inline pills, the Outline and links show the same word.

When you change the type, a title that is only a callout's name or alias is replaced too. A title you wrote yourself stays.

### Adding metadata

Metadata goes after a pipe, inside the brackets. Two keys help you get there:

- **Tab** writes the ID and leaves the cursor before the `]`.
- **|** completes a half-typed ID, adds the pipe and opens a menu of colors and other words.

Neither key adds or rewrites the `]`.

## Metadata and callout IDs

Metadata never changes the callout type. `[!note]`, `[!note|purple]` and `[!note|green]` are all **Note**.

A color in the metadata paints that one callout only. `[!note|purple]` is a purple Note, and every other Note keeps its color. Other words hide its title or its icon, or move the icon to the other end. All three formats can carry metadata. See [Callout metadata](13-callout-metadata.md).

All three formats render in Live Preview, Reading view and PDF exports.

A website made from your vault needs one extra step before any of them looks right. See [Publish to the web](16-publish-to-the-web.md).

## Browsing the built-in callouts

Callout Studio includes Obsidian's thirteen built-in callouts. Open the plugin settings, then **Built-in callouts**.

![The Built-in callouts page, listing Obsidian's callouts with their IDs and colors](../../assets/user-guide/formats-builtin-list.svg)

Each row shows the icon, the name, and the IDs and aliases under the name. Two tags may follow a name:

- **Default** marks the fallback callout.
- **Auto** marks a callout that follows the default fallback style.

<details>
<summary>How a long name and many IDs fit on one row</summary>

A name that is too long ends in "…". The row does not grow taller.

When the IDs don't all fit, the line shows those that fit, whole, then a count such as **+3**. Hover over the count to see the rest. The line follows the window as you resize it.

An ID is never cut in half. In a very narrow window, the count can be all there is. The one exception is a callout with a single long ID: it ends in "…", and hovering shows all of it.

</details>

<details>
<summary>How a row shows the callout's color</summary>

On a computer, two small circles before the buttons show the accent and the background.

On a phone or iPad there are no circles. The icon sits on a tile of the background color, and the name is written in the accent. A very light accent can be hard to read on a light page; the tile still shows it.

The rows are ordinary Obsidian setting rows. The up and down arrows move between them, and Enter goes to the row's first button.

</details>
