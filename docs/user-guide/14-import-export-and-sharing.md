# Import, export & sharing

You can:

- Move your callouts over from **Callout Manager** or **Admonition**.
- Import a **Callout Studio backup**.
- Export your block callout styles as **plain CSS**.

## Import from another plugin

If your vault has Callout Manager or Admonition when you install Callout Studio, a welcome banner appears at the top of the settings.

![The welcome banner offering to import from Callout Manager](../../assets/user-guide/import-banner.svg)

You can also start it yourself: **Settings → Callout Studio → Import and export**, then **Import…**. Choose where your callouts come from.

![The Import from window: a Callout Studio backup, Callout Manager or Admonition](../../assets/user-guide/import-source.svg)

Names, colors, icons and uploaded pictures come over.

### Choose what to import from

![The Callout Manager import window, with This vault selected and a box for copied styles](../../assets/user-guide/import-plugin.svg)

Select an option, then click **Import**. Only the selected option is imported.

**This vault** reads the other plugin's data directly. It is the most complete way, and nothing needs exporting first. It appears only when there is something to import.

The second option depends on the plugin:

<details>
<summary>Admonition: a file</summary>

1. In Admonition's settings, under **Import & export**, click **Download all** in the **Export custom types as JSON** row.
2. Here, click **Upload** and pick that file, or drag it onto the box.

The box then shows the file's name, and **Replace** lets you pick another. A shared pack in the same format, or a `data.json` from another vault, works too.

</details>

<details>
<summary>Callout Manager: copied styles</summary>

1. In Callout Manager, click **Copy**.
2. Here, click **Paste**, or paste into the text box yourself.

A `data.json` from another vault works too: open it, copy everything and paste it. Your clipboard is read only when you click **Paste**.

</details>

### Problems in the data

Entries that can't be imported are listed before anything happens:

- **Red:** the entry is skipped.
- **Orange:** one value is dropped.

If nothing is valid, **Import valid only** stays dimmed. Fix the listed problems and try again.

A copy of your current setup is saved to the [backups folder](15-syncing-and-backups.md#automatic-backups) first. While saving is paused, importing is refused. Your CSS snippets folder is never read or changed.

### What transfers

<details>
<summary>Callout Manager data (data.json)</summary>

- **Comes over:** custom types, supported icons, separate light and dark accent colors, and types without a style of their own.
- **Doesn't:** per-theme rules and custom CSS.

Callout Studio uses one icon for light and dark, and tells you where they differed.

</details>

<details>
<summary>Callout Manager copied styles</summary>

- **Comes over:** the callout IDs it recognizes, icons and one accent color.
- **Doesn't:** the other settings, and custom types you never styled.

</details>

<details>
<summary>Admonition (JSON)</summary>

- **Comes over:** custom types, titles you set, colors, supported library icons and uploaded pictures.
- **Doesn't:** custom CSS, hidden titles, copy buttons, commands, color-injection options and global plugin settings.

Options you used that are lost are listed for you.

Admonition's `ad-*` code blocks in your notes are not converted. They still need Admonition, or a separate conversion to native callouts. An icon with a named library comes over more reliably than a bare name found in several libraries.

</details>

<details>
<summary>Size limits</summary>

An import can have up to 16 MiB, 1,000 entries per list or object, 50,000 values in total and 32 levels of nesting. Split larger setups. Anything bigger is rejected before it is imported.

A long report shows the first 200 problems and the total. A picture can be rejected for its pixel size even when the file is small.

</details>

## Import a Callout Studio backup

Use this to bring back a setup you exported earlier.

Before anything changes, you see what the file will do.

![The question before importing a backup, with what it adds and replaces](../../assets/user-guide/import-confirm.svg)

What happens when you import:

- Callouts with the same ID are replaced. Others are added.
- Only the settings the file contains are restored.
- Your other pictures, commands and palettes stay.
- A palette with the same name as yours replaces yours, and its callouts take the new colors.

Your current setup is saved to the backups folder first. While saving is paused, **Import** is unavailable.

To go back to a version saved automatically, use [Version history](15-syncing-and-backups.md#version-history) instead. See also [Syncing & backups](15-syncing-and-backups.md).

## Export a CSS snippet

Click **Export…** in the settings, then **Export** on **Standalone CSS snapshot**.

![The Export as window: a Callout Studio backup or a CSS snapshot](../../assets/user-guide/export-format.svg)

The file is saved in your vault's CSS snippets folder. Use it in a vault without Callout Studio, or on a website not made with one of [the three services below](#show-callouts-on-a-website).

> [!IMPORTANT]
> The CSS file is **not a backup**. You can't import it back as a setup. Use the Callout Studio backup for that.

Limits of the snippet:

- It covers **block callouts** only, not Heading or Inline.
- It is a copy of today's design. Export again after changes.
- A callout your theme draws entirely is left out.

<details>
<summary>If the CSS file is all you have</summary>

Open it, copy everything, and use the Callout Manager import with **Copied styles**. It recovers each callout's name, icon and one color.

A callout your theme draws under only some of its IDs is exported with all of them, because the snippet may be used without that theme.

</details>

## Show callouts on a website

Sites made with Obsidian Publish, Quartz or Digital Garden don't run Callout Studio. Your callouts lose their look there.

![The Publish to the web row in the settings](../../assets/user-guide/website-row.svg)

On a computer or tablet, under **Website** in the settings, click **Set up** beside **Publish to the web**. A panel walks you through it. See [Publish to the web](16-publish-to-the-web.md).

Those files are not a backup either.
