# Create your first callout

There are two ways to make a callout:

- Design it in the plugin settings.
- Create it from autocomplete, while you write.

## Create one in settings

Open **Settings → Callout Studio**. On the first page, open **My callout types**.

![Callout Studio's first settings page, with My callout types in its first box](../../assets/user-guide/create-settings.svg)

Click **+** above the list. On a phone or tablet, use the **Add new callout** row at the end of the list.

![The My callout types page with two callouts and the + button above them](../../assets/user-guide/create-my-types.svg)

Then fill in the editor:

1. **Display name:** the readable name. It is also the title when a note gives none.
2. **Callout IDs:** the word you type in your notes. The first one fills in from the display name.
3. **Color:** one of Obsidian's colors, an extra preset or a saved palette.
4. **Icon:** click it, search for another and confirm.
5. **Preview:** check the Heading, Inline and Block forms.
6. **Icon adjustments:** change the size and position of the icon, separately for each form.
7. Click **Create callout**.

![The callout editor for Project note, with previews of all three formats](../../assets/user-guide/create-editor.svg)

The callout is now ready in all three formats.

### More than one ID

Add more IDs to give a callout aliases. To remove one, click the small **x** on its pill. With the keyboard, press Tab until the pill is selected, then Backspace.

An alias looks and behaves like the first ID, with one difference: the title. As in Obsidian, `[!attention]` reads **Attention**, not **Warning**.

Text fields and dropdowns show no tooltip when you hover over them. Screen readers still read their labels.

## Create one while typing

Type `> [!`. Before you type a name, autocomplete's list ends with **New callout**. It opens the editor empty. Press ↑ to reach it from the top of the list.

![Autocomplete after > \[! with nothing typed, scrolled to New callout at the end](../../assets/user-guide/autocomplete-new-callout.svg)

Start typing a name, such as `> [!project`. The last row changes to **Create "project"**. Callouts that match what you typed stay above it. A name a callout already has gets no such row.

![Autocomplete after > \[!project: Project note, then Create "project" in the last row](../../assets/user-guide/autocomplete-typed.svg)

Select it. The editor opens with the name filled in, ready for a color and an icon.

Nothing is saved until you click **Create callout**. If you close the editor, the token stays in your note and uses the default fallback style.

## Turn autocomplete off

Autocomplete is on by default. Open **Settings → Callout Studio**, then **Autocomplete and metadata** under **Editor**.

![The Autocomplete and metadata page, with a box for callouts and a box for metadata](../../assets/user-guide/settings-autocomplete.svg)

- **Callout autocomplete:** turn it off, and typing opens nothing. **Insert empty callout** and **Wrap in callout** still open the list so you can pick a type.
- **Include your theme's callouts:** turn it off to leave your theme's callouts out of the list. This switch appears only while your theme adds some, or while it is off.

A callout left out of the list still works in your notes. Typing its full name never offers to create it again.

The menu after `|` has its own switch on the same page. See [Callout metadata](13-callout-metadata.md#metadata-settings).
