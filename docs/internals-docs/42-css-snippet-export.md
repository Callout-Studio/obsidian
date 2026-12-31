# The CSS exports

The user can export the look of their callouts as a CSS file. There are two such files, because
there are two kinds of places to use it:

| In the export window | For | The file |
| --- | --- | --- |
| **Standalone CSS snapshot** | A vault that does not have the plugin | `callout-studio-custom.css`, in the vault's `snippets` folder |
| **CSS for other apps** | An app that shows Markdown and accepts CSS, such as VS Code | `callout-studio-other-apps.css`, [handed to the user](40-import-export.md#handing-over-a-file) |

In another vault, Obsidian still builds the callout, so the snapshot only has to color it. Another
app builds nothing, so the second file has to do more.

## The snapshot: what is in it

The rules come from `CSSInjector`, the same code that styles the notes. So the snippet and
the plugin cannot disagree.

| In the file | Not in the file, and why |
| --- | --- |
| The user's callouts, and changed built-in ones | Heading and inline callouts: the plugin builds their HTML, and CSS cannot |
| **Block callout** settings: border, corners, sizes | The fallback style: it would restyle callouts the user never touched |
| Colors after the pipe, such as `[!tip\|pink]` | Rules for a theme's own callout background and frame: the other vault has another theme |

There is one more difference: in a PDF, icons that are not Obsidian's own print as a
pencil. To print them the plugin adds a real drawing to the page, and CSS cannot do that.

## The snapshot: never turned on by the plugin

The snippet is written only when the user presses **Export**, and it stays off. This is on
purpose:

- In this vault the plugin already styles the callouts. The snippet would be an old copy
  of the same rules, and some of them could win over the new ones.
- Versions up to 2.5.0 wrote a snippet and turned it on by themselves. After the plugin
  was removed, the file stayed and kept styling the vault.

Obsidian remembers snippets by name, even after the file is gone. So a snippet that the
user turned on once is on again when it is exported again. In that case the plugin says
so in a notice.

## The snapshot: writing the file safely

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

- **It asks for no class of an app.** So one file fits all of them. Only VS Code is named, because
  its theme can be dark while the computer is light. The one other class it looks for has `anchor`
  in its name: some apps put a link to the heading at its start.
- **A heading and a quote need `:has()`.** An old browser engine leaves out only that part of a
  rule, and still draws the inline callouts.
- **An unknown callout looks like the fallback callout**, and shows its own name.
- **It reads nothing of the active theme.** The other app does not have it.
- **It says the corners and the place of the text itself.** A website has its own callout to fall
  back on, and another app has none. So where the user chose nothing, the file gets what Obsidian
  and the theme draw at the time of the export. The settings measure it (`naturalBlockLook.ts`).

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/cssSnippetExport.ts` | The snapshot: what goes in, and whether to write |
| `src/manager/cssSnippetFile.ts` | The snapshot: the header and the fingerprint |
| `src/manager/otherApps/anchor.ts` | Other apps: the address |
| `src/manager/otherApps/noteCopy.ts` | Other apps: the text of the copy |
| `src/manager/otherApps/stylesheet.ts` | Other apps: the CSS |
| `src/manager/otherApps/save.ts` | Other apps: saving both files, and the item in the menu |
| `src/settings/ExportFormatModal.ts` | The buttons and the notices |

In `CSSInjector`, the functions that take `standalone = true` make the rules of the snapshot.
