# Fallback styles & discovery

Your settings hold only the callouts you create, import or discover.

Typing or pasting an unknown callout into a note saves nothing. It simply gets the **Default fallback** look.

## Discover callouts already in your vault

Open **Settings → Callout Studio → My callout types**. Click **Scan for callouts**, below the list.

![Two types found by a scan, both marked Auto](../../assets/user-guide/fallback-discovery.svg)

The scan reads your saved notes and adds the types that are missing from the list. The row says **Scanning…** while it runs, and a message then says how many were added.

A scan never changes your notes, your existing types or your styles. From your theme, it adds only the types your notes use.

### Create just one

Right-click an unknown callout in a note and choose **Create new callout**.

![The right-click menu of an unknown callout, with Create new callout](../../assets/user-guide/unknown-menu.svg)

The editor opens with that ID, ready to style.

## Choose the fallback appearance

By default, an unknown callout looks like Obsidian's **Note**.

Find **Default fallback callout** in the settings to choose another look. It can be one of your own callouts. **New callout**, at the end of the list, makes one and chooses it.

![The open list of the Default fallback callout setting](../../assets/user-guide/fallback-picker.svg)

Two labels help you in the callout lists:

- **Default** marks the fallback callout itself.
- **Auto** marks a saved callout that follows the fallback instead of having its own look.

To go back to **Note**, click **Reset to default** beside the picker.

### What the fallback applies

The fallback looks a little different on each format:

- **Block:** color, background, icon and content color. A rule for that exact callout in your theme or a CSS snippet wins, icon included.
- **Heading and Inline:** the full fallback design.

Your [global styling](06-global-styling.md), such as borders and corners, reaches an unknown block callout only once you save it.

A CSS snippet that styles a callout does not add it to Callout Studio.

<details>
<summary>Why a theme's callout can't be the fallback</summary>

The fallback syncs to your other devices. A theme's callout exists only where that theme is active, so elsewhere the setting would point at nothing.

To use one as the fallback, save it first: let **Scan for callouts** find it in a note, or import it. It then appears in the picker.

</details>

<details>
<summary>After you delete a callout</summary>

If you delete the callout you chose as the fallback, **Note** is selected again. Callout Studio asks first, and **Undo** restores your choice.

A deleted callout that notes still use becomes unknown again. It takes the fallback look, and a scan can find it. The same goes for an ID you remove and leave in your notes.

See [Delete a custom callout](07-editing-replacing-and-deleting.md#delete-a-custom-callout) and [Remove, rename or move an ID](07-editing-replacing-and-deleting.md#remove-rename-or-move-an-id).

</details>

## Apply or leave the fallback style

To make a saved callout follow the fallback, open its three-dot menu. Choose **Use default fallback style**.

![A callout's three-dot menu, including Use default fallback style](../../assets/user-guide/row-menu.svg)

Its icon and color change right away. **Undo** in the notice brings its own design back, as long as you haven't edited it since.

To make it independent again, edit any part of its design. The **Auto** label goes away.

Callouts from your theme work differently: the theme controls how they look. See [Theme integration](19-theme-integration.md).
