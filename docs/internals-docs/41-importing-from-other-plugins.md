# Importing from other plugins

The plugin can read callouts from **Callout Manager** and from **Admonition**. Both use
one window and the same steps. Only the part that reads the data is different.

## Where the data comes from

The window shows up to two choices:

| Choice | Callout Manager | Admonition |
| --- | --- | --- |
| **This vault** | Its `data.json` | Its `data.json` |
| The other one | A text box, for copied styles | A `.json` file |

**This vault** is the recommended one. It works even when the other plugin is turned off,
because the plugin only reads its file. It never writes to it. If there is no such file,
or nothing useful in it, this choice is not shown.

The text box has a **Paste** button. That is the only place where the plugin reads the
clipboard.

## One window, two sources

A `PluginImportSource` is everything the window needs to know about one plugin. It has no
UI code.

1. The source reads the text and returns a **batch**: how many callouts were found.
2. `batch.plan()` returns a **plan**: the problems, and what would be done. Nothing has
   changed yet.
3. The window shows the report if there are problems, and saves a backup.
4. `plan.apply()` adds the callouts.

The checks, the size limits and the backup are the same as when
[importing a backup](40-import-export.md).

To support a third plugin, write one more source and add a row in `ImportSourceModal.ts`.

## From Callout Manager

`data.json` is better than copied styles. It has separate colors for light and dark mode,
and callouts that were created but never styled. Copied styles were already worked out for
the mode that was on the screen.

- **Only the main color is imported.** The background is left empty, so Obsidian's own
  background is used. A palette with this color is found, or made.
- **A color that depends on a theme** is used only when there is no other one, and the
  report says so.
- **Custom CSS and a different icon for each mode** cannot be imported. The report says
  so.
- **A new callout with no color** gets a gray one if it was created in Callout Manager.
  Otherwise it is skipped. A callout that the vault already has keeps its color.

### CSS that Callout Studio made

Releases 2.10.0 to 3.3.0 could export a CSS snippet. The export is gone, but the file may
still be in a vault's `snippets` folder. The text box reads it, which helps a user who
lost the settings file and has only the CSS. It brings back a part:

| What | What comes back |
| --- | --- |
| ID | As CSS spells it, with a dash for a space. Each extra ID becomes its own callout. |
| Color | The light one. The dark one only if there is no light one. |
| Icon | Obsidian's own, or an emoji |
| Any other icon | Nothing. A callout in the vault keeps its icon, and a new one gets a pencil. |
| Name | Not in the file. A new callout is named after its ID. |

Three rules in `calloutCssParse.ts` make this work:

- A color from a `.theme-dark` rule is kept apart, so it never replaces the light one.
- Where the plugin draws an icon itself, `--callout-icon` says `lucide-pencil` only to
  hold its place. The drawing is in the rule of `.callout-icon::after`: an emoji is read
  from its `content`, and an empty `content` means art that CSS cannot give back.
- A name inside `:not()` is not read, because the rule is not for it. The plugin's own
  fallback rule names every callout that way, so this matters for its live stylesheet.

## From Admonition

- **Icons.** Each Admonition icon pack has a matching library here. If the pack is not
  named, the plugin looks for the name in several libraries.
- **The user's own pictures** become images of this plugin. See
  [Your images](18-your-images.md).
- **No color?** A new callout gets a default blue (`#448aff`), with a warning. A callout
  that the vault already has keeps its color.
- **An existing callout is renamed** only if the file has a title for it.
- **Not imported:** the command, the copy button, a hidden title, and a title without a
  color. The report lists them.
- **`ad-note` code blocks in notes are not changed.** The import adds callout types. It
  does not touch notes.

Missing icon drawings are downloaded after the window closes.

## The offer in the settings

A new user who has one of these two plugins turned on also sees an offer to import, at the
top of the settings. It appears only after the welcome window opened by itself, and it is
gone for good once the user closes it or an import succeeds.

## Where the code is

| File | What it does |
| --- | --- |
| `src/settings/pluginImport/PluginImportModal.ts` | The window |
| `src/settings/pluginImport/pluginImportSource.ts` | What a source is; reading the other plugin's file |
| `src/settings/pluginImport/pluginImportFlow.ts` | Which of the two choices is used |
| `src/settings/pluginImport/calloutManagerImportSource.ts`, `admonitionImportSource.ts` | The two sources |
| `src/utils/calloutManagerFormat.ts`, `calloutCssParse.ts` | Reading Callout Manager's data and CSS |
| `src/utils/calloutManagerImport.ts` | Turning it into callouts |
| `src/utils/admonitionFormat.ts`, `admonitionIcons.ts` | Reading Admonition's data and icons |
| `src/utils/admonitionImport.ts` | Turning it into callouts |
| `src/settings/competitorImportBanner.ts`, `competitorImportState.ts` | The offer |
