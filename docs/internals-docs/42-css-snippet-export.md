# CSS for other apps

The user can export the look of their callouts as a CSS file, for an app that shows Markdown and
accepts CSS, such as VS Code. In the export window it is **CSS for other apps**, and the file,
`callout-studio-other-apps.css`, is [handed to the user](40-import-export.md#handing-over-a-file).

Such an app builds no callout, so the file has to do all of it.

## Other apps: how a note gets its callouts

To another app, `[!tip]` is plain text, and CSS cannot see text. But Markdown itself can turn it
into a link. A line anywhere in the file says where `[!tip]` leads:

```markdown
## [!tip] My title

[!tip]: #callout:tip+heading "Tip"
```

The app now shows a link with the text `!tip`. This is standard Markdown, so almost every app
does it. The CSS file then draws the link, and hides its text.

So the user needs two files: the CSS once, and a **copy of each note** with such lines at its
end. **Save a copy for other apps** makes the copy. It is a command, and an item in
[the menu of a note](29-commands-and-menus.md#the-menu-of-a-note).

- **The user's own text does not change.** That was a decision: nobody has to learn another way
  to write a callout.
- **The lines never go into the note itself.** Obsidian would make links of them too, and in
  Reading view a heading or an inline callout that is a link is not drawn.

### What the address says

A stylesheet cannot tell `## [!tip] Title` from `## About [!tip]`, because it does not see the
text before a link. The copy knows, so the address says it:

| Part | Means |
| --- | --- |
| `#callout:tip` | The callout, by its own ID, also where the note writes an alias. Any letter that is not `a`–`z`, a digit or `-` is written as its code. |
| `+inline` | It is only used inside lines |
| `+heading`, `+block` | A heading, or a quote, starts with it |
| `+heading-name`, `+block-name` | The same, but without a title. So the name is shown. |
| `+heading-untitled`, `+block-untitled` | The same, and `hide-title` hides the title. `-apart` after it: an empty line follows the title. |
| `+hide-title`, `+hide-icon`, `+end-icon` | [The layout words](11-unknown-callouts-and-metadata-colors.md#layout-words). Only those that do something there. |
| `+line-rtl` | With a layout word: what is beside the icon is read from right to left. |
| `+rtl` | The name is in Hebrew or Arabic, so it is read from right to left. |
| `=pink` | The color after the pipe, as in `[!tip\|pink]` |

One `[!tip]` has one address in the whole note. That is where most
[limitations in the user guide](../user-guide/14-import-export-and-sharing.md#what-looks-different-there)
come from. If a heading starts with `[!tip]`, then an inline `[!tip]` in another heading has
`+heading` too, and colors all of it.

### What the CSS does with it

| What it finds | What it draws |
| --- | --- |
| A link with such an address | An inline callout |
| A heading that starts with one that says `+heading` | A heading callout |
| A quote that starts with one that says `+block` | A block callout |
| One of GitHub's alerts | The block callout with that word |

One file is for all apps, and it should work in as many as possible. That decides a lot:

- **It asks for no class of an app**, except where an app says that it is light or dark. VS Code can
  be dark while the computer is light. So can JupyterLab, and pages with `data-theme`.
- **It finds the callout where the app puts it.** Some apps put every piece of a line in a `<span>`,
  or a link to the heading at its start, with `anchor` in its class.
- **It draws GitHub's alerts too.** Some apps, such as IntelliJ IDEA, make an alert of `> [!note]`
  before they look for a link. An alert has the word but not the name, so the sheet says the name.
- **Colors are written as `rgba()`**, and the accent as three numbers. An engine that does not know
  `color-mix()` drops the whole declaration when there is a variable in it, so a second, older
  one before it would not help.
- **A heading and a quote need `:has()`.** An old browser engine leaves out only that part of a
  rule, and still draws the inline callouts.
- **An unknown callout looks like the fallback callout**, and shows its own name.
- **It reads nothing of the active theme.** The other app does not have it.
- **It says the shape of a block callout itself.** A website has its own callout to fall back on, and
  another app has none. So the file gets the padding, the corners, the thin line and the place of
  the text as Obsidian and the theme draw them at the time of the export. `naturalBlockLook.ts`
  measures it. What the user chose comes first.
- **A hidden title is the user's own text**, with no element around it. So for `hide-title` the icon is
  taken out of the line, and the line is pushed out of sight in a heading, or shrunk to nothing
  (`::first-line`) in a quote. The side of the icon depends on the direction of the line, which only
  the copy knows.
- **A title in a gradient has one color.** The gradient has to be the background of the text alone.
  The name of an inline callout is an element of its own (`::after`), but a title is not, and
  Chromium paints a gradient on `::first-line` in the wrong place.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/otherApps/anchor.ts` | The address |
| `src/manager/otherApps/noteCopy.ts` | The text of the copy |
| `src/manager/otherApps/stylesheet.ts` | The CSS |
| `src/manager/otherApps/shapes.ts` | How it finds the three shapes |
| `src/manager/otherApps/layoutRules.ts` | The layout words in it |
| `src/manager/otherApps/save.ts` | Saving both files, and the item in the menu |
| `src/settings/ExportFormatModal.ts` | The button |

## The CSS snippet that was removed

Releases 2.10.0 to 3.3.0 had a second export, a **CSS snippet** for a vault without the plugin,
or for a site that builds callouts as Obsidian does. It wrote `callout-studio-custom.css` into the
vault's `snippets` folder, and styled block callouts only.

It was removed after 3.3.0. Publish, Quartz and Digital Garden have their own way
([Publish to the web](43-publish-to-the-web.md)), and another vault can install the plugin and
import a backup.

Files that people saved are still in their vaults, and two things still know about them:

- The plugin does not take its words for the user's own (the `|` menu and colors), and a
  preview borrows none of its rules (`EXPORTED_SNIPPET_NAME` in `manager/theme/customCssApi.ts`).
  For the weight of selectors it is read like any snippet.
- Its colors and icons can be [imported as copied styles](41-importing-from-other-plugins.md).
