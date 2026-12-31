# Danger zone

Open **Settings → Callout Studio** and scroll to **Danger zone**. It has three rows:

- **Restore an earlier version** replaces your setup with a saved one. See [Version history](15-syncing-and-backups.md#version-history).
- **Convert to standard Markdown** removes Callout Studio's syntax from your notes.
- **Reset everything** returns the plugin to its defaults.

All of them ask before they change anything.

![The Danger zone, with its three rows](../../assets/user-guide/danger-zone.svg)

## Convert to standard Markdown

Use this when you move your notes to an app without Callout Studio, or stop using heading and inline callouts.

To see a note with its callouts in another app, you don't have to convert it. [Save a copy for that app](14-import-export-and-sharing.md#show-a-note-in-another-app) instead.

Click **Review conversion**. The settings close and a review opens in the right sidebar. **Nothing changes yet.**

The **?** button at the top of the sidebar opens **About conversion**: examples of what changes, and a backup warning.

![The About conversion window, with Before and After examples](../../assets/user-guide/conversion-help.svg)

The review tab never opens by itself. If you leave it open, Callout Studio closes it at the next launch.

### What gets converted

| Before | After |
| --- | --- |
| `# [!type]` | `# type` |
| `# [!type] Title` | `# Title` |
| `Word [!type] word` | `Word type word` |
| `Word [!type]{Text} word` | `Word Text word` |

This applies to every type, including unknown types and aliases.

- **Stays:** the text inside `{…}`, with its Markdown formatting.
- **Goes:** icons, colors and metadata.
- A token without text becomes the type as written in the note, not its display name.
- An empty `{}` becomes nothing.
- Special characters are escaped where needed, so no new Markdown structure appears.

Block callouts such as `> [!example]` stay. Inline callouts inside them are still converted.

Your settings and callouts stay, and the plugin stays installed. Other Obsidian features in your notes stay too.

### What is not converted

These stay exactly as written: code blocks, inline code, frontmatter, comments, math, raw HTML and callout-like text inside links.

<details>
<summary>Unfinished or nested callouts</summary>

Only complete inline callouts that stand on their own are converted. These stay, and the review doesn't list them:

- A `{` that never closes on its line: `[!example]{unfinished`.
- An inline callout inside another: `[!example]{outer [!example]{inner}}`. Both stay.
- A type broken by a bracket: `[!broken[!inner]]`.
- A line where removing the token would start a raw HTML block, or would change a formula, such as `$x$[!example]{5}`. The whole line stays.

Other complete callouts on the same line are still converted. Fix these by hand, before or after.

</details>

<details>
<summary>Heading details</summary>

A heading needs a space after its `#` marks; `#Title` is not repaired. A `+` or `-` in the heading text stays. Braces right after a heading's type are part of the heading text.

</details>

### Review the proposed changes

![The review sidebar, with selected changes and their Before and After previews](../../assets/user-guide/conversion-review.svg)

Changes are grouped by file, as in Obsidian's **Search**. Each row is one change, with **Before** and **After**.

- **Choose** with the checkboxes. The box at the top selects all or none, and shows a dash when only some are selected.
- **Open a note** by clicking the file's name.
- **Jump to the exact spot** by clicking a row's format label or **Before** text.
- **Fold a file** with the triangle before its name.

The top of the sidebar says how many changes are selected, such as **5 of 5 replacements selected**. Under it, it counts the heading links that will be updated, if any.

<details>
<summary>Highlights and updates while you work</summary>

**Jumping to a spot** makes it glow briefly. Your cursor stays where it was, and the row stays highlighted until you click or type in the note.

**The highlight follows your cursor,** as in [Find callouts](10-find-callouts.md#follow-your-cursor). It marks the inline callout your cursor touches, or the heading callout on its line, or else a **Heading link** on that line. A line you just typed on is marked once the review catches up.

Also:

- Switching notes scrolls to that file's changes.
- More results load as you scroll.
- A thin line across the top means the review is updating. Problems show in orange.
- A folded file stays folded while the review updates.
- Each inline callout gets its own row, even when several share a line. Long text wraps in full.

</details>

### Change a replacement

Click a row's **After** text, or its pencil, and type.

- **Enter**, or a click outside the field, saves.
- **Escape** discards what you typed.
- The **return arrow** brings the automatic replacement back.

Saving changes only the preview. Your notes change when you convert.

<details>
<summary>The editor in detail</summary>

The pencil appears when you point at a row or tab to it. On touch devices it is always there. Right-click a row and choose **Custom replacement** for the same editor.

The whole text is selected, so typing replaces it. **Before** stays visible. The field holds only the replacement, not the words around it, and a heading's `#` marks can't be edited. Editing doesn't tick or untick the row.

The return arrow shows only when the text differs from the automatic one:

- While you edit, it returns to your last saved text. If you haven't typed anything, it returns to the automatic one.
- Otherwise, it returns to the automatic one, like **Restore default replacement** in the right-click menu.

While a field is open, **Convert selected** is dimmed.

</details>

<details>
<summary>What a replacement can't do</summary>

- It must fit on one line. Pasting several lines is blocked.
- A heading title can be renamed, but not removed, moved to another level, or given another heading or protected syntax.
- An unsafe replacement, or one that clashes with a link, is rejected or unticked. If you click away from an invalid one, it is discarded with a notice.

An unfinished edit is lost if the review goes out of date or closes. Saved replacements stay while the sidebar is open. If the original text in the note changes, disappears or becomes ambiguous, your replacement is discarded and that change is unticked.

</details>

### Links to changed headings

Links and embeds that point to a changed heading are updated too. They show as **Heading link** rows, and follow your heading replacements.

<details>
<summary>Which links are covered</summary>

Wiki links and internal Markdown links are covered: same-note links, relative paths, parent or child headings, custom heading titles and reference-style links. Link labels and titles stay.

- If a heading change would make a link ambiguous, that change is left out and the review says why.
- Incomplete links, missing targets and unknown syntax stay as written. The converter doesn't guess.
- Web links and block references are not changed.

</details>

### Apply the conversion

> [!WARNING]
> **Back up your whole vault first.** Conversion edits your Markdown files directly. There is no undo, and Callout Studio makes no copy of your notes. A settings export doesn't include notes.

1. Save your open notes, and pause editing and sync.
2. Click **Convert selected**.
3. Read the warning and click **Convert permanently**.

![The last confirmation, with the Convert permanently button](../../assets/user-guide/conversion-confirm.svg)

**Cancel** leaves your notes unchanged. Once conversion starts, closing the sidebar doesn't stop it.

**Convert selected** is dimmed when it can't run. Click it to see why: for example, a note has unsaved changes or nothing is selected.

If you edit a note during the review, the preview refreshes. New or changed rows start unticked.

<details>
<summary>If something goes wrong partway</summary>

Before writing, Callout Studio checks that your notes still match the preview. A changed, moved, deleted or unreadable note, or unsaved text, stops it.

If a problem appears after some notes were written, it stops and says what was done. The rest waits under **Finish conversion**, which checks the notes again and never overwrites later edits.

Finish before you restart or disable the plugin. The plan is not saved to disk.

</details>

## Reset everything

**Reset everything** returns Callout Studio to a clean state. It removes or restores:

- Every custom callout you created.
- Your uploaded pictures and custom commands.
- Your changes to Obsidian's built-in callouts.
- Global styles: borders, font scale, shape, spacing and alignment.
- Heading and inline callout settings, and the fallback style.
- **Autocomplete and metadata** settings, including your own words.
- Saved color palettes.
- Right-click menu customization.
- The order of your icon libraries, and which are hidden.
- Downloaded Material Symbols artwork and other cached data.

It keeps:

- **Your theme's callouts,** which stay while that theme is active.
- **Downloaded icon libraries.** Delete them on the **Icon libraries** page under **Colors and icons**, or with **Manage libraries** in the icon picker. The reset arrow there removes them all.

### Before it resets

A window lists what you would lose. Tick **I have read and understood** to unlock the button.

![The reset confirmation, listing what would be deleted, with an unticked box](../../assets/user-guide/reset-confirmation.svg)

Then a copy of your setup is saved to the [backups folder](15-syncing-and-backups.md#automatic-backups) and checked. **If no copy can be saved, nothing is reset.**

<details>
<summary>What the window lists</summary>

It counts your custom callout types, uploaded pictures, custom commands and saved palettes. If notes use those types, it says how many callouts that is. A second list shows how many built-in callouts you changed, and which settings return to their defaults. Anything you have none of is left out.

If you click the button before ticking the box, the box shakes and turns red for a moment.

</details>

<details>
<summary>When nothing happens</summary>

- Everything is already at its defaults: a message says there is nothing to reset.
- Saving is paused: **Reset everything** is unavailable. Fix the saving problem first.
- The reset shows but couldn't be saved: a message says so.

</details>

### Getting your setup back

**There is no undo button.** Open [Restore an earlier version](15-syncing-and-backups.md#version-history) and restore **Before Reset everything**.

> [!IMPORTANT]
> In a synced vault, the reset can reach your other devices, and the backups folder syncs too. If you may want your setup later, export a [complete backup](15-syncing-and-backups.md) and keep it somewhere else.

To undo just one icon or color, use the return arrow in the callout editor. To restore one built-in callout, choose **Reset to default** in its three-dot menu.
