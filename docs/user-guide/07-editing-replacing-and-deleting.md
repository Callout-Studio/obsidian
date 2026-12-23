# Editing, replacing & deleting

A change to a callout's color, icon, name or IDs shows everywhere the callout appears.

Your notes themselves change only when you say so. If saving would change what they hold, Callout Studio [asks first](#remove-rename-or-move-an-id).

## Where your callouts are

Open **Settings → Callout Studio**:

- **My callout types:** your callouts.
- **Built-in callouts:** Obsidian's callouts.
- **Callouts from your theme:** your theme's callouts.

Each page has a search field that finds a callout by name or ID. Obsidian's **Search settings…** finds your callouts too.

## The three-dot menu

Open a callout's three-dot menu, or right-click its row.

![A callout's three-dot menu, with its actions in groups](../../assets/user-guide/row-menu.svg)

The actions come in groups:

1. **Find callouts**, with the number of uses.
2. **Replace in vault…** and **Convert uses to plain text**, which change your notes.
3. **Duplicate**, **Reset to default** or **Use default fallback style**, which change the callout.
4. **Delete**, in red.

You see only the actions that apply to that row.

<details>
<summary>How the menu behaves</summary>

When no note uses the callout, **Find callouts** shows 0 and is greyed out. If that count arrives after the menu opened, **Replace in vault…** and **Convert uses to plain text** grey out too.

The menu opens under the button, and a second press closes it. On a computer or tablet, scrolling the settings or resizing the window also closes it. On a phone, it opens at the bottom of the screen and stays open while the keyboard closes. Rotating the device or leaving Settings closes it everywhere. A long menu scrolls inside itself.

</details>

## Edit a callout

Click the pencil beside a callout. Change what you like and click **Save changes**.

![Editing a built-in callout, with reset arrows beside the changed icon and color](../../assets/user-guide/edit-callout.svg)

Only the previews in the editor change while you work. Your notes keep showing the saved callout until you save.

The preview also shows what your theme, snippets and Obsidian add to the callout by its name.

On a phone or tablet, tapping the preview shows its Markdown without opening the keyboard.

### Reset a built-in callout

Changed IDs, icons, colors and icon adjustments each get a small return arrow. An adjustment arrow resets only its own format.

To undo everything at once, choose **Reset to default** in the three-dot menu.

Reset to default also removes the IDs you added. If your notes use one, **Update your notes?** opens first:

- **Leave them as they are** (chosen at first): your notes don't change, and those callouts get the default style.
- **Change them to:** rewrites them to one of the built-in's own IDs, with **Undo**.

**Cancel** changes nothing.

<details>
<summary>Resetting only the Callout IDs</summary>

The return arrow on **Callout IDs** restores Obsidian's ID and aliases. Your own aliases leave the callout when you save, and if notes use them, you are asked what to do first.

If another callout now holds one of the original aliases, nothing changes and the field shows the conflict.

</details>

## Remove, rename or move an ID

Saving never changes your notes behind your back.

When your edit affects callouts already in your notes, **Save changes** first opens **Update your notes?**. It lists what changed and how many callouts and notes are affected.

![The Update your notes? window, after renaming a callout and removing an ID](../../assets/user-guide/note-changes.svg)

You answer one question:

- **Leave them as they are** (chosen at first): your notes don't change. Callouts with an old ID, such as `[!test]`, get the default style.
- **Change them to:** rewrites each old ID to one of this callout's IDs, the main one unless you pick another. Titles that Callout Studio wrote change too, such as *Idea* to *Insight*. Your own titles stay.

Then click **Save changes**, or **Cancel** to go back with nothing saved.

If you changed only the display name, the question is about titles that still read the old name.

Nothing is asked when no note uses what you changed.

### Keep an old ID, or undo

To keep an old ID working, add it back in **Callout IDs** before saving.

After notes were changed, the notice offers **Undo** for a few seconds. It restores the notes, unless you have edited them since. It does not undo the change to the callout, so a removed ID stays removed.

If some notes can't be read, the window still asks, without numbers.

### Move an ID to another callout

An ID belongs to one callout. If you type one that is taken, a message says whose it is. When it can move, click **move it here**.

![Typing an ID that another callout has, with the move it here link](../../assets/user-guide/id-move-here.svg)

When you save, this callout takes the ID. No note changes: callouts written with that ID take this callout's style.

- **Make an ID its own callout:** create a callout with that name, then **move it here**.
- **Turn a callout into an extra ID of another:** delete it first, then add its ID to the other one.
- **IDs that can't move:** Obsidian's built-in IDs, IDs your theme draws, and another callout's first ID.

## Duplicate a custom callout

Choose **Duplicate** in the three-dot menu.

The copy keeps the whole look and settings. Its name and ID end in `copy`, then `copy 2`, and so on. Your notes keep using the original.

**My callout types** then opens and the new row flashes.

Built-in callouts and theme-only callouts can't be duplicated.

<details>
<summary>More about duplicating</summary>

A link to a deleted color palette is copied too, and shows as **Deleted color**.

Extra IDs get their own suffixes, and long names are shortened to make room.

If duplicating fails, you see an error and no half-made copy is added. If a later saving step fails after the full copy was stored, that copy is kept.

</details>

## Replace a callout across the vault

Use this when every use of one type should become another.

1. Open the callout's three-dot menu.
2. Choose **Replace in vault**.
3. Pick the new callout. Type to filter; **Enter** takes the top match.
4. Click **Replace**.

![Choosing the replacement in the Replace in vault window](../../assets/user-guide/replace-callout.svg)

Block, Heading and Inline uses all change, and their content stays. Callouts in code or math don't change, because they are [not counted as uses](10-find-callouts.md#scanning-behavior-and-exclusions). This edits your notes, so only the **Replace** button starts it, never **Enter**.

The notice offers **Undo** for a few seconds. It restores every changed note you haven't edited since. Only the latest replacement or conversion can be undone, until Obsidian closes.

## Delete a custom callout

Choose **Delete** in the three-dot menu. It removes the callout from your list. It never changes a note.

- **No note uses it:** it is deleted right away.
- **Notes use it:** you are asked first, with the number of uses and files.
- **It is your Default fallback callout:** you are always asked, because **Note** becomes the fallback.

![The question before deleting a callout that notes use](../../assets/user-guide/delete-confirm.svg)

Callouts left in your notes stay as you wrote them. They just get the default style.

### Getting it back

- **Undo** in the notice brings it back with its icon and colors, and as the fallback if it was one. A new callout with the same ID is left alone.
- **Scan for callouts** finds it in your notes and adds it again, without its old design.
- Importing it again also brings it back.

Built-in and theme callouts can't be deleted. Both still offer **Replace in vault** and **Convert uses to plain text**.

While saving is paused, **Delete** is unavailable, because the deletion couldn't be saved.

## Convert a callout's uses to plain text

To remove a callout from your notes but keep the text, choose **Convert uses to plain text**. You confirm first.

| Format | Before | After |
| --- | --- | --- |
| Heading | `## [!type] Title` | `## Title` |
| Heading, no title | `## [!type]` | `## type` |
| Inline | `[!type]{text}` | `text` |
| Inline, no text | `[!type]` | `type` |

A **block** callout loses its `[!type]` marker. Its title stays as a line above the content. A blank line is added if text sat right above it.

Heading and inline callouts become the same text as with **Convert to standard Markdown** in the [Danger zone](18-danger-zone.md). An inline callout that can't be read safely, such as one with another inside its `{…}`, is left as it is. So is anything that is [not counted as a use](10-find-callouts.md#scanning-behavior-and-exclusions), such as a callout in code or math.

The callout type stays in your list. You can delete it afterwards.

The notice offers **Undo**, which restores every changed note you haven't edited since.

If some notes can't be updated, you are told, and the converted ones stay converted. Fix the file or sync problem and run it again.
