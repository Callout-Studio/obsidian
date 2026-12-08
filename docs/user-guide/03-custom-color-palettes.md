# Custom color palettes

To change a callout's color, open the callout for editing and use the **Color** menu.

![The open color menu in the callout editor, with saved palettes and Obsidian's colors](../../assets/user-guide/color-menu.svg)

Your saved palettes are listed first, under **Custom**. Then come the built-in colors:

- **Obsidian callouts**, in Obsidian's exact shades: Blue, Cyan, Green, Orange, Red, Purple and Gray.
- **Color presets:** Coral, Yellow, Teal, Sky, Indigo, Grape, Plum, Pink and Brown.

Hover over a color to preview it on the callout. Click it, or use the arrows and Enter, to choose it.

The last row, **New palette**, makes a palette of your own. See [Create a saved palette](#create-a-saved-palette). Once you type, it reads **Create "…"** with your words, under the colors that match. A name a color already has gets no such row.

<details>
<summary>Colors that were renamed or removed</summary>

Violet is now **Purple**, and Bubblegum is now **Pink**. Callouts that used them keep their color and show the new name.

Amber, Lime and Crimson left the menu: Yellow replaces the first two, and Red replaces Crimson. Callouts that use one keep their exact color and its name. To choose one again, save it as your own palette.

</details>

## Create a saved palette

In the plugin settings, open **Saved color palettes**, in the **Colors and icons** box.

![The Saved color palettes page with three palettes](../../assets/user-guide/palette-list.svg)

Click **+** above the list. On a phone or tablet, use the **New palette** row at its end.

You can also start from a callout: choose **New palette** at the end of its **Color** menu. Save the palette, and the callout you are editing takes it.

![The end of the color menu in the callout editor, with New palette under the color presets](../../assets/user-guide/color-menu-new.svg)

![A new palette called Ocean, with a base color, intensity and a live preview](../../assets/user-guide/palette-editor.svg)

1. Give the palette a name.
2. Choose a **Base color**. The background follows it.
3. Click **Save**.

### Set the colors one by one

Click the sliders button at the end of the **Colors** heading. It opens three colors:

- **Accent color**
- **Background color**
- **Text color**, for the text inside the callout

![Separate accent, background and text colors, with a warning about low contrast](../../assets/user-guide/palette-colors.svg)

The same button, now an undo arrow, returns to one base color and drops your hand-picked colors. It appears only with the **Solid** style.

A warning triangle marks an Accent or Text color that is hard to read on the background. You can still save.

### Check light and dark mode

Each mode keeps its own colors. You edit the mode Obsidian is showing, and the other one keeps what the base color gave it.

To see the other mode, click the sun or moon button at the end of the **Colors** heading. All of Obsidian switches while the window is open, so the preview shows what your notes will look like. Closing the window switches back.

### When Save stays dimmed

**Save** is dimmed when another palette already has the same name or the same colors. Press it, and a message says which.

Built-in colors count too. The exception is a palette you saved before a built-in color took its name: a palette called **Pink** from before the Pink preset still saves.

In dark mode, a background darker than the page, such as black, shows exactly as you chose it.

### The palette's metadata word

A palette's name also works in a note: **Comic Red** is written `comic-red`. So `[!note|comic-red]` paints one callout with that palette.

**Save** is dimmed when two palettes would get the same word. Two older palettes, such as **Note dark** and **Note (dark)**, may already share one. They still save, and a line under the name says only one of them answers to it. See [Callout metadata](13-callout-metadata.md).

## Background styles

The **Style** menu has three choices:

- **Solid:** one background color.
- **Gradient:** a second color and a direction. You can also turn on **Gradient title text**.
- **Transparent:** no background. The title and icon keep the base color, and your theme's borders stay.

![A gradient palette called Sunset, with two colors and direction controls](../../assets/user-guide/palette-gradient.svg)

<details>
<summary>Themes that put the color somewhere else</summary>

Some themes and Style Settings layouts keep a callout's body neutral. AnuPpuccin's Sleek, Vanilla Normal and Vanilla Plus layouts put the color on a title bar. Your block callouts follow: the background, solid or gradient, fills the title bar. A transparent palette leaves it empty.

Layouts with no background at all, such as GitHub Theme's callout style or Minimal's outlined callouts, show no background. The base color still colors the title, icon and frame.

</details>

## Edit, delete, and restore palettes

- **Edit:** click the pencil beside a palette. Every callout linked to it updates across your vault.
- **Delete:** click **✕**, or select the row and press **Delete**. Callout Studio asks first, and says how many callouts are linked.

### Renaming a palette

A new name may change the palette's metadata word. If your notes use the old word, Callout Studio asks whether to update them.

It doesn't ask when the old word means something else too, such as the built-in `pink` or a word your theme or a CSS snippet styles. Those notes stay as they are and take that other meaning.

### After deleting a palette

Your notes never change. A callout that names the palette in its metadata goes back to its own color, or to a built-in color of the same name.

Callouts that used the palette keep their exact colors. In the editor, the **Color** row shows **Deleted color**.

![A callout whose saved color was deleted, with a Restore link](../../assets/user-guide/palette-deleted.svg)

Click **Restore** to save those colors as a palette again. **Deleted color** stays until you save a palette or choose another color.
