# Windows and dialogs

The plugin has about twenty windows. They share one shell, so they look and behave the
same. This page covers the shell, the plain question, and the windows that have no page
of their own.

## Making a window

```ts
class MyModal extends Modal {
  onOpen() {
    const bar = applyModalChrome(this, { footer: true });
    this.setTitle(t("my.title"));
    // … fill this.contentEl …
    addCancelButton(bar, t("confirm.cancel"), () => this.close());
  }
  onClose() {
    removeModalChrome(this);
    this.contentEl.empty();
  }
}
```

`applyModalChrome()` gives you:

- **A body that scrolls**, between a title and a button bar that stay in place. This is
  Obsidian's own layout for long windows.
- **Escape that closes an open list first**, and the window only after that.
- **A mark on a window that opens above another one.** On a phone, that is how the
  window below gets darker.

Leave out `footer` for a window with no buttons. Always set a title: a test checks it.
How a window looks and closes is checked by the [story](46-build-and-test.md#stories-in-the-real-obsidian)
that opens it.

Two windows do not use the shell: the plain question below, and the welcome window.

**Focus.** `autofocusOnDesktop(input)` puts the cursor in a field, but only on a
computer. On a phone it would open the keyboard over half of the window. Use it for a
window that starts with an empty field, such as a new callout or a search. A window that
edits something existing opens with no field selected.

## Asking a question

```ts
const yes = await new ConfirmModal(app, t("deleteModal.title"), message)
  .withMascot(subtitle)
  .confirm();
```

- The answer is `true` only for the confirm button. **Cancel**, Escape and ✕ are all
  `false`.
- The confirm button has the focus, so Enter confirms.
- The confirm button is red, because most questions are about losing something. Pass
  `"cta"` as the kind when nothing is lost, such as an import.
- `withMascot(subtitle)` adds a second line to the title and [the mascot](39-mascot.md)
  next to it. A phone shows only the line.
- **Reset everything** also has a checkbox. Until it is checked, the button does not
  work, and pressing it shakes the checkbox.

## When a button gets "…"

A button ends with `…` only when the next step asks for a **detail that the button does
not name**.

| Button | Why |
| --- | --- |
| **Import…**, **Export…** | You still have to choose from where, or in what format |
| **Replace…** | You still have to choose with what |
| **Delete** | Only "are you sure?" comes next |
| **Create note** | It happens at once |

Use the one character `…`, not three dots. When you add a text with `…`, also add it to
the list in `tests/uiCopyEllipsis.test.ts`. The test fails until you do.

## The command window

This is where the user makes [a command of their own](29-commands-and-menus.md).

- The window builds all its rows once, and hides the ones that do not matter now. *Fold
  state*, for example, is shown only for a block callout.
- It returns a draft and changes nothing itself. `command/commandFlows.ts` saves it.
- The same command cannot be made twice.
- A theme callout offers only the block format.

**Shortcuts.** The plugin never sets one. It shows the shortcut and opens Obsidian's own
**Hotkeys** page. Obsidian has no public API for this, so `hotkeyLink.ts` checks every
step. A shortcut it cannot read is not shown. If the page cannot be opened, a notice
says so.

## The welcome window

It opens once, on a new installation.

> [!IMPORTANT]
> The welcome window must never create `data.json`. On a second device, the user's real
> settings may still be on their way. So opening it writes "seen" only on this device.
> `settings.welcomeSeen` reaches `data.json` later, with the next real save.

To see it again while you work on it, open one of these addresses:

| Address | Opens |
| --- | --- |
| `obsidian://callout-studio-welcome` | The welcome window |
| `obsidian://callout-studio-import-banner` | The offer to import from another plugin |

There is no button for them in the settings.

## Editing a callout that the theme draws

Always open the editor with `openCalloutEditorFor(plugin, def)`. If the theme draws the
callout, there is nothing to edit. The function then opens a window that only *shows* the
callout, and returns `null`.

## All the windows

| Window | More about it |
| --- | --- |
| Callout editor, **Update your notes?** | [The callout editor](36-callout-editor.md) |
| Palette editor, palette in notes | [Colors and palettes](16-color-system.md) |
| Icon picker, **Manage icon libraries** | [The icon picker](37-icon-picker.md) |
| Quick insert | [Inserting callouts](27-inserting-callouts.md) |
| Replace a callout in the vault | [Replacing and deleting](32-replacing-and-deleting.md) |
| Conversion help | [Converting to standard Markdown](33-converting-to-markdown.md) |
| Version details | [Backups and version history](23-backups-and-version-history.md) |
| Import, import report, export | [Import and export](40-import-export.md) |
| Import from another plugin | [Importing from other plugins](41-importing-from-other-plugins.md) |
| Command window, theme callout, license, welcome | This page |

The license window lists every icon library with its license. The list comes from the
libraries themselves, so a new library appears there without extra work.

## Where the code is

| File | What it does |
| --- | --- |
| `src/settings/modalChrome.ts` | The shell |
| `src/settings/ConfirmModal.ts` | The plain question |
| `src/settings/modalAutofocus.ts` | Focus, on a computer only |
| `src/ui/menuEscape.ts` | Which part gets the Escape key |
| `src/settings/CommandEditorModal.ts`, `src/settings/command/` | The command window |
| `src/settings/hotkeyLink.ts` | Reading shortcuts, and opening the Hotkeys page |
| `src/settings/WelcomeModal.ts`, `welcomeRouting.ts`, `welcomeDemo.ts` | The welcome window |
| `src/settings/developerProtocols.ts` | The two addresses |
| `src/settings/openCalloutEditor.ts`, `ThemeCalloutPreviewModal.ts` | The editor, or the theme's callout |
| `src/settings/LicenseModal.ts` | The license window |
