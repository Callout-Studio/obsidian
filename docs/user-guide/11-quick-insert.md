# Quick insert

Quick Insert lets you pick a callout with the mouse, instead of typing it.

## Open Quick Insert

Put the cursor in a note. Then click the paintbrush with a plus in Obsidian's left ribbon.

![The Quick insert button in Obsidian's ribbon](../../assets/user-guide/quick-insert-ribbon.svg)

You can also run **Callout Studio: Quick insert block callout** from the Command Palette.

![The Quick insert window with search, a filter and previews of each callout](../../assets/user-guide/quick-insert.svg)

Search by name, ID or alias. Then click a preview, or its insert button.

- **On an empty line,** you get an empty callout.
- **Otherwise,** your selection or the paragraph is wrapped, as by [Wrap in callout](09-commands-and-hotkeys.md#what-gets-wrapped).

Quick Insert makes **block callouts only**. For Heading and Inline callouts, use autocomplete or the [commands](09-commands-and-hotkeys.md).

On a computer the search field is ready for typing. On a phone or tablet, tap it first.

## Searching by alias

If you search for an alias, such as `tldr` for **Abstract**, that alias is what gets inserted: `> [!tldr] Tldr`.

![Searching for tldr shows the Abstract callout under that alias](../../assets/user-guide/quick-insert-alias.svg)

With no search, or when the name matched, the first ID and the name are used.

## Filter by source

Click the funnel beside the search field.

![The source filter open, with My callouts selected](../../assets/user-guide/quick-insert-filter.svg)

- **All:** every block callout.
- **Built-in:** Obsidian's callouts that your theme doesn't control.
- **Your theme's name** (or **Theme callouts**): every callout your theme controls.
- **My callouts:** the ones you created, imported or discovered.

The funnel stays lit while the list is filtered. Your choice is remembered on each device.

<details>
<summary>When a source is empty or missing</summary>

The theme source appears only when your theme supplies or restyles a callout. If it was your last choice and is now missing, **All** is shown for the time being.

A callout of yours moves to the theme source while your theme controls it.

An empty source explains why. With a search typed, it means nothing in that source matches. If **My callouts** is empty, it points you to **Create new callout type**, or to the theme source when your theme controls all of yours.

</details>

## Long lists

With hundreds of callouts, more are drawn as you scroll down. Search and filters always cover all of them.

## Edit from the same window

Click the pencil beside a callout to edit it. The preview updates, and you can insert it right away.

Quick Insert stays tied to the note you opened it from. If that note closes or leaves editing mode, open Quick Insert again.

## Move or hide the ribbon icon

Drag the icon to move it. To hide it, use Obsidian's own ribbon settings. The Command Palette command still works.
