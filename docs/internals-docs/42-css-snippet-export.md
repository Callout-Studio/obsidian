# The CSS snippet export

The user can export the style of their callouts as one CSS file, for a vault that does not
have the plugin. In the export window it is called **Standalone CSS snapshot**.

The file is `callout-studio-custom.css`, in the vault's `snippets` folder.

## What is in it

The rules come from `CSSInjector`, the same code that styles the notes. So the snippet and
the plugin cannot disagree.

| In the file | Not in the file, and why |
| --- | --- |
| The user's callouts, and changed built-in ones | Heading and inline callouts: the plugin builds their HTML, and CSS cannot |
| **Block callout** settings: border, corners, sizes | The fallback style: it would restyle callouts the user never touched |
| Colors after the pipe, such as `[!tip\|pink]` | Rules for a theme's own callout background and frame: the other vault has another theme |

There is one more difference: in a PDF, icons that are not Obsidian's own print as a
pencil. To print them the plugin adds a real drawing to the page, and CSS cannot do that.

## The plugin never turns it on

The snippet is written only when the user presses **Export**, and it stays off. This is on
purpose:

- In this vault the plugin already styles the callouts. The snippet would be an old copy
  of the same rules, and some of them could win over the new ones.
- Versions up to 2.5.0 wrote a snippet and turned it on by themselves. After the plugin
  was removed, the file stayed and kept styling the vault.

Obsidian remembers snippets by name, even after the file is gone. So a snippet that the
user turned on once is on again when it is exported again. In that case the plugin says
so in a notice.

## Writing the file safely

The first lines of the file hold a **fingerprint**: a SHA-256 of everything below them.
With it, the next export knows what it is looking at:

| The file on disk | What happens |
| --- | --- |
| Not there | It is created |
| Ours, and nothing changed | Nothing is written, so nothing syncs |
| Ours, and the callouts changed | It is replaced |
| Edited by hand, or not ours | The plugin asks first |

For this to work, the same settings must always give the same bytes. So there is no date
and no version in the file, and the callouts are sorted by ID. The active theme still
counts: it decides how strong the selectors are and how a color is written. So after a
change of theme, an export may replace the file.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/cssSnippetExport.ts` | What goes in, and whether to write |
| `src/manager/cssSnippetFile.ts` | The header and the fingerprint |
| `src/settings/ExportFormatModal.ts` | The button and the notices |

In `CSSInjector`, the functions that take `standalone = true` make this version of the
rules.
