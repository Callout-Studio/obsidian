# Callout Studio internals

How the code of Callout Studio works, for anyone who wants to read it or change it.

- **New to the code?** Read [01](01-overview.md) to [07](07-loading-and-migrations.md) in
  order. Every other page stands on its own.
- **Opening a pull request?** Read [Contributing](../CONTRIBUTING.md) for the process,
  [Extending the plugin](49-extending.md) for the places a change has to reach, and
  [Common pitfalls](50-common-pitfalls.md) for the traps.
- **Writing a theme?** Read the [guide for theme authors](15-guide-for-theme-authors.md).
- **Checking privacy?** [Privacy](52-privacy.md) lists every download, and what the plugin
  reads, changes and keeps.
- **Calling the plugin from another one?** Read [API.md](../API.md).
- **Only using the plugin?** Read the [user guide](../user-guide/README.md).

## Start here

What the plugin is made of, and how a callout is stored.

| File | What it covers |
| --- | --- |
| [01-overview.md](01-overview.md) | What the plugin does, its main loop, its folders and five rules |
| [02-architecture.md](02-architecture.md) | The parts, who listens to the registry, and how a change reaches the notes |
| [03-plugin-lifecycle.md](03-plugin-lifecycle.md) | What happens when the plugin starts and stops, and in which order |
| [04-data-model.md](04-data-model.md) | What is in `data.json`: a callout, the settings, the built-in callouts |
| [05-callout-ids.md](05-callout-ids.md) | The spellings of one ID, the helpers that compare them, aliases and the pipe |
| [06-callout-registry.md](06-callout-registry.md) | Reading and changing callouts, and what gets saved |
| [07-loading-and-migrations.md](07-loading-and-migrations.md) | How saved data is loaded, and how old data is repaired |

## CSS and themes

How a callout gets its look, and how the plugin lives with the user's theme.

| File | What it covers |
| --- | --- |
| [08-css-generation.md](08-css-generation.md) | How the stylesheet is built, and what is in it |
| [09-css-cascade.md](09-css-cascade.md) | Who wins when a theme, a snippet and the plugin style the same callout |
| [10-icon-painting-and-pdf-export.md](10-icon-painting-and-pdf-export.md) | Icons that CSS alone cannot draw, and what is different in a PDF |
| [11-unknown-callouts-and-metadata-colors.md](11-unknown-callouts-and-metadata-colors.md) | The fallback look, and colors such as `[!note\|purple]` |
| [12-previews.md](12-previews.md) | Showing a callout that is not saved yet |
| [13-theme-callouts.md](13-theme-callouts.md) | Which callouts belong to the theme, and how the plugin finds out |
| [14-theme-appearance.md](14-theme-appearance.md) | Measuring the icon and color that a theme draws |
| [15-guide-for-theme-authors.md](15-guide-for-theme-authors.md) | How to write callouts in a theme so that they work well with the plugin |

## Colors and icons

Where colors and icons come from, and how they are stored.

| File | What it covers |
| --- | --- |
| [16-color-system.md](16-color-system.md) | Palettes, colors made from one color, and see-through backgrounds |
| [17-icons.md](17-icons.md) | The icon libraries, downloading, and the one function that draws an icon |
| [18-your-images.md](18-your-images.md) | The user's own pictures: storing, cleaning and coloring them |

## Saving and sync

How settings are saved, moved between devices and brought back.

| File | What it covers |
| --- | --- |
| [19-where-data-lives.md](19-where-data-lives.md) | Every file and every place on the device |
| [20-saving-settings.md](20-saving-settings.md) | What one save does, and how to know that it worked |
| [21-sync.md](21-sync.md) | Merging the changes of several devices |
| [22-paused-saving.md](22-paused-saving.md) | When the settings file is missing or broken |
| [23-backups-and-version-history.md](23-backups-and-version-history.md) | Earlier versions, restoring, comparing, and resetting everything |

## Editor

Callouts inside a note: drawing them and writing them.

| File | What it covers |
| --- | --- |
| [24-render-roles.md](24-render-roles.md) | Block, heading and inline callouts, and the one parser that finds them |
| [25-live-preview.md](25-live-preview.md) | Drawing heading and inline callouts while the user edits |
| [26-reading-view.md](26-reading-view.md) | Drawing them in finished HTML, and keeping open notes up to date |
| [27-inserting-callouts.md](27-inserting-callouts.md) | Insert, wrap, unwrap, and the Quick insert window |
| [28-autocomplete.md](28-autocomplete.md) | The lists that open after `[!` and after the pipe |
| [29-commands-and-menus.md](29-commands-and-menus.md) | Built-in commands, the user's own commands, and the right-click menu |
| [30-outline-and-links.md](30-outline-and-links.md) | Hiding `[!id]` in the outline and in links, and jumping to a callout |

## Vault

Actions that read or change many notes.

| File | What it covers |
| --- | --- |
| [31-finding-callouts.md](31-finding-callouts.md) | How a note is read (code, lists, math), the index, the sidebar, and **Scan for callouts** |
| [32-replacing-and-deleting.md](32-replacing-and-deleting.md) | Delete, Replace, Convert uses to plain text, and Undo |
| [33-converting-to-markdown.md](33-converting-to-markdown.md) | Leaving the plugin: turning its formats into standard Markdown |

## Settings screens

The settings tab, the windows, and the controls they share.

| File | What it covers |
| --- | --- |
| [34-settings-tab.md](34-settings-tab.md) | The settings as a tree that Obsidian draws, and its rules |
| [35-settings-controls.md](35-settings-controls.md) | Buttons, pickers, fields, sliders, callout rows and notices |
| [36-callout-editor.md](36-callout-editor.md) | The window that creates and edits a callout |
| [37-icon-picker.md](37-icon-picker.md) | The window that chooses an icon, and managing the libraries |
| [38-windows-and-dialogs.md](38-windows-and-dialogs.md) | The shell of every window, questions, and the smaller windows |
| [39-mascot.md](39-mascot.md) | The brush with a face: where it appears, and how it moves |

## Import, export, web

Moving callouts into the plugin, out of it, and onto a website.

| File | What it covers |
| --- | --- |
| [40-import-export.md](40-import-export.md) | The backup file, and how it is checked and combined with the vault |
| [41-importing-from-other-plugins.md](41-importing-from-other-plugins.md) | Callout Manager and Admonition |
| [42-css-snippet-export.md](42-css-snippet-export.md) | A CSS file for a vault without the plugin, and one for other Markdown apps |
| [43-publish-to-the-web.md](43-publish-to-the-web.md) | What the plugin writes into the vault for a website |
| [44-web-targets.md](44-web-targets.md) | How the site draws the callouts, and the two site plugins |

## Shipping and extending

Building, testing, releasing, and the checklists for something new.

| File | What it covers |
| --- | --- |
| [45-translations.md](45-translations.md) | Texts, languages, and how a language is downloaded |
| [46-build-and-test.md](46-build-and-test.md) | Running from source, the tests, formatting, and the pictures |
| [47-release-and-docs-sites.md](47-release-and-docs-sites.md) | Releasing a version, the site plugins, and how these pages become a website |
| [48-public-api.md](48-public-api.md) | What other plugins can read, and what the code promises them |
| [49-extending.md](49-extending.md) | Checklists: a callout field, a style option, a menu item, an icon library |
| [50-common-pitfalls.md](50-common-pitfalls.md) | Mistakes that are easy to make here |
| [51-logging.md](51-logging.md) | What to log, when to tell the user, and where to look when something is wrong |
| [52-privacy.md](52-privacy.md) | Downloads, what is read and changed, and what is kept |
