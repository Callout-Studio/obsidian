# Global styling

Global styling sets the shape and layout of all your callouts at once.

In the plugin settings, find **Global styling**. Each format has its own page.

![The three Global styling rows: heading, inline and block](../../assets/user-guide/global-rows.svg)

Changes apply right away, across your whole vault. Changing one format never changes the others.

## How the pages work

A live preview sits at the top of each page.

- **Reset one control:** click the arrow (↺) beside its value.
- **Reset a whole box:** click the arrow in the box's heading, such as **Borders**.

An arrow appears only when you changed something.

**Borders** are four switches: **Top**, **Right**, **Bottom** and **Left**. **Border thickness** appears once a side is on.

You can also find every control with Obsidian's **Search settings…**. Try "corner", "border" or "title size".

<details>
<summary>How the preview behaves</summary>

The preview stays in place while the controls scroll under it. On a phone, it scrolls with the page.

While you hold the **Spacing between headers** slider, a stack of headers takes the preview's place.

</details>

## Heading callouts

You can change:

- Which sides have a border, and how thick it is.
- The vertical padding and the space between headings (**Title spacing**).
- How round the corners are.
- Whether the fold arrow shows (**Show fold arrow**).

![The Heading callout style page, with a live preview and its controls](../../assets/user-guide/global-heading.svg)

## Inline callouts

You can change:

- The text size inside the pill, apart from the rest of the note.
- How round the corners are, up to 25px.
- Which sides have a border, and how thick it is.

![The Inline callout style page, with a pill preview and its controls](../../assets/user-guide/global-inline.svg)

The icon and spacing scale with the text, and the pill stays centered in its line.

Click the pill in the preview to see its Markdown. On a phone or tablet, tap it; no keyboard opens.

## Block callouts

Block callouts have the most controls:

- Border sides, thickness and corner rounding.
- The size of the title and of the content, separately.
- **Align content with title**: the content starts where the title text starts. When it is off, the content starts under the icon. Both work in left-to-right and right-to-left layouts. A callout with [`hide-title`, `hide-icon` or `end-icon`](13-callout-metadata.md#hide-the-title-or-the-icon) has no such indent.

![The Block callout style page, with a live preview and its controls](../../assets/user-guide/global-block.svg)

### What Obsidian and your theme decide

**Corner rounding** and **Align content with title** first show how Obsidian and your theme draw your callouts. If you change one of them, your choice wins. To undo it, click the arrow (↺) beside **Corner rounding**, or press the switch again.

Obsidian 1.16 draws callouts differently from earlier versions: the corners are rounder, and the content starts under the title. To get the earlier look back, set **Corner rounding** to 4px and turn off **Align content with title**.

The **Borders** switches are only for the border that Callout Studio adds. Obsidian 1.16 also draws a thin line of its own around a callout. It stays, and the switches don't count it.

## Callouts your theme draws

These settings apply to callouts that Callout Studio draws. A callout your theme owns keeps the theme's look. See [Theme integration](19-theme-integration.md).

To have Callout Studio draw every callout, turn off **Use your theme's callout styles**. See [Turning your theme's callout styles off](19-theme-integration.md#turning-your-themes-callout-styles-off).
