# Custom icons & emojis

Open a callout for editing and click its icon. The icon picker opens.

![The icon picker searching for book, with the Book open icon selected](../../assets/user-guide/icon-picker.svg)

Search, pick an icon and click **Confirm**. **Confirm** stays dimmed until an icon is selected. Switching to another source clears your selection.

## Built-in sources

The picker can offer eight libraries, besides your own pictures: Lucide, Tabler Icons, Material Symbols, Emoji, Font Awesome, Octicons, RPG Awesome and Simple Icons.

Not all of them are on your device at first:

- **Lucide and Emoji** work right away.
- **Material Symbols** downloads only the icons you use, one at a time, to keep storage small.
- **The others** need one quick download. After that they work offline.

### The source menu

The menu next to **Choose source** lists only what you can pick right now.

![The open source menu, with All sources and the libraries on this device](../../assets/user-guide/icon-sources.svg)

- **All sources**, under **Search**, searches every library at once.
- **Libraries** are those on this device, in [your order](#manage-icon-libraries).
- The line at the bottom says how many more you can download. It is not a button: use **Manage libraries** for that.

<details>
<summary>More about the source menu</summary>

Counts are rounded, such as **3.8K+**. Headings stay pinned while their rows scroll. The menu fits the window height and scrolls inside it, even with larger interface text.

The line about downloads goes away once every library is on your device, and comes back when you delete one. On a phone, the menu drops its **Choose source** caption to leave room for the library's name.

Arrow keys highlight only the keyboard's row, even if the pointer rests on another. Move the pointer to highlight the row under it again.

</details>

### Search and filters

Search works offline. Filters at the top narrow the results by category, style, stroke weight or emoji skin tone, depending on the source.

![The emoji picker searching for hand, with a medium skin tone selected](../../assets/user-guide/icon-emoji.svg)

In **All sources**, each library's heading shows how many of its icons match.

<details>
<summary>How the picker is laid out, and how the keyboard works</summary>

Each filter is as wide as its current choice, and the search field takes the rest of the row. On a phone, the filters move to a row of their own. For Material Symbols, search sits above the filters. The skin tone menu shows a sample hand beside each tone.

The source menu and the search field stay in place as results change. A library's license and credit line stays at the bottom, even when only a few icons match.

On a computer, the search field is ready for typing when a source opens. On a phone or tablet, tap it when you want to type.

With the keyboard, Tab enters the grid once, on the selected icon or the first one. The arrow keys move inside it, and the next Tab goes to the buttons.

</details>

<details>
<summary>When a callout's library is not on this device</summary>

This happens when you deleted the library, or downloaded it only on another device.

The callout keeps its icon, and the picker opens on that library. In the source menu it is listed first, under **Deleted library**. It stays there while you look at other libraries.

Where its icons would be, the picker offers to download it. Download it to pick a new icon from it, or choose from another library. It still counts as a library you can download.

A library you [hid](#manage-icon-libraries) is listed under **Current icon** when it holds the icon you are editing.

</details>

## Manage icon libraries

You can open the list of libraries from two places:

- **From the icon picker:** click **Manage libraries**. The window opens over the picker, so your unsaved choice stays.
- **From the settings:** open **Icon libraries** in **Colors and icons**.

![The Manage icon libraries window, with available libraries and libraries to download](../../assets/user-guide/icon-libraries.svg)

The libraries are grouped in up to three boxes:

- **Available libraries:** what the picker offers, in its order.
- **Libraries to download:** not on this device yet.
- **Hidden libraries:** built-in libraries you hid. Shown only when there are some.

### Download, delete or hide

Each row has one button:

- **Download or trash:** for libraries you download. The row shows the number of icons and the size.
- **Hide or show:** for **Lucide**, **Material**, **Emoji** and **Custom Icons**. They come with the plugin and can't be deleted.

Hiding **Material** also stops the picker from loading its preview font from Google, unless the callout you are editing has a Material icon.

A downloaded library takes its place in your order rather than jumping to the end. The last available library can't be removed.

### Deleting a library that callouts use

Callout Studio lists those callouts first, including the one you are editing, even before you save it.

They keep their icons: a copy of each is saved with your settings. You only need the library again to pick new icons from it.

A library nothing uses is deleted at once. While saving is paused, a library that callouts use can't be deleted.

### Change the order

Drag a row in **Available libraries** by its handle. Or focus the handle and use the up and down arrows.

The reset arrow at the end of that heading puts everything back: the default order, every library shown and no downloads. It asks before deleting any downloaded library, and it never downloads anything. It appears only while something differs from the defaults.

Your order and hidden libraries sync with your settings. Downloads don't. Each device downloads its own.

<details>
<summary>Smaller details of this window</summary>

The settings row shows how many libraries the picker offers on this device, such as **4 of 9 available**, or **All 9 available**.

While a callout editor is open, the settings page can't delete a library; a message asks you to finish with the editor first. Hiding, showing, reordering and downloading still work.

Your search in the picker stays when you return. If you removed the library you were in, the same search continues in **All sources**.

While you drag, a slot in your accent color shows where the row will land. Holding it near the top or bottom scrolls the list.

The list scrolls on its own only when the library you pressed moves out of sight: down after you delete or hide it, up when its download finishes.

</details>

## Brand logos

**Simple Icons** holds logos of companies, products and projects, such as GitHub, Docker, Python and Notion. It is one download of about 4.5 MB, and works offline afterward.

Logos are listed by Simple Icons' short names, so Node.js is `nodedotjs` and C++ is `cplusplus`. Search also finds `node.js`, `nodejs`, and `twitter` for X.

Before you use one:

- **Logos are trademarks.** Use a logo only for the company or product it belongs to, and follow its owner's brand guidelines.
- **Some logos are missing on purpose.** Simple Icons dropped some brands, and Callout Studio leaves out logos whose license restricts their use. If you have the right to use one, add it under **Custom Icons**.
- **Some logos ask for credit.** The scales icon (**License**) at the bottom of the plugin settings lists them, and what was left out and why.

## Use your own graphic

Choose **Custom Icons** as the source. Then click the picture-plus icon beside the search field, or drop files into the panel.

![The Custom Icons source with three uploaded pictures](../../assets/user-guide/icon-custom.svg)

You can add SVG, PNG, JPEG and WebP files. To delete one, hover over it and click **X**. You are warned first if a callout uses it.

An SVG can keep its own colors or take the callout's color. Taking the callout's color suits flat icons and one-color logos. Other formats keep their colors.

Your files stay on your device, with the plugin settings. See [Privacy](../internals-docs/52-privacy.md).

<details>
<summary>Size limits</summary>

- A file can be up to 5 MiB.
- A PNG, JPEG or WebP picture can have up to 16,777,216 pixels, and no side longer than 16,384.
- SVG files have their own size and complexity limits. Scripts, external references and unsafe embedded pictures are removed or rejected.
- All your pictures together share a limit on pixels and on SVG complexity. Very large collections may be only partly accepted.

A backup import that would pass the limits is rejected. An Admonition import reports the pictures it can't add and keeps your existing ones.

</details>

## Adjust or remove the icon

In the callout editor, change the icon's size and its horizontal and vertical offset.

Each format has its own settings: **Block icon adjustments**, **Heading icon adjustments** and **Inline icon adjustments**.

To use no icon, hover over the icon tile and click **X**. The title and content realign by themselves.
