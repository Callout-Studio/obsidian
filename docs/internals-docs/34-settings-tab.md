# The settings tab

The plugin does not draw its settings page itself. It gives Obsidian a **tree** that
describes the page, and Obsidian draws it. This is Obsidian's "declarative settings"
API.

Because of this, the page looks like every other Obsidian page, moves with the arrow
keys, and appears in Obsidian's settings search. The price is a set of rules you have
to follow. They are on this page.

## The main page

`settingsTree.ts` puts the boxes in order. Each box is built in its own module.

| Box | What is in it |
| --- | --- |
| *(no heading)* | Notices: a saving problem, or one offer (import, website) |
| *(no heading)* | The three lists of callouts, and **Default fallback callout** |
| **Colors and icons** | **Saved color palettes**, **Icon libraries** |
| **Global styling** | One page for each role: heading, inline, block |
| **Editor** | Autocomplete and metadata, the right-click menu, commands |
| **Website** | **Publish to the web** |
| **Import and export** | Both open a window |
| **Danger zone** | Restore an earlier version, convert to Markdown, reset |
| *(no heading)* | Footer: language, links, license, version |

## Kinds of rows

| Kind | Who draws it | Use it for |
| --- | --- | --- |
| `control` | Obsidian | A plain switch |
| `action` | Obsidian | A row that is one big button, such as **Scan for callouts** |
| `render` | A function of ours | A button, a slider, a picker, a callout |
| `page` | Obsidian | A row that opens another page |
| `list` | Obsidian | Rows the user can add, delete or drag |

`rowParts.ts` has ready-made rows: `toggleRow()`, `buttonRow()` and more. Start there.

## How a switch saves

Obsidian's own way to save a control is `saveData(plugin.settings)`. For this plugin
that would be a disaster: `data.json` also holds every callout, and they would all be
gone.

So `SettingsTab` overrides both sides:

- `getControlValue(key)` reads the setting. The key is a path, such as
  `"headingCallouts.showFoldArrow"`.
- `setControlValue(key, value)` writes the setting and calls
  `registry.settingsChanged()`, which repaints and saves.

A key that does not exist changes nothing and logs a warning.

A switch that is more than one field has an `OwnControl`: its own way to read and write.
`DeclarativeSettings` keeps these by their keys.

## Showing what Obsidian does

**Corner rounding** and **Align content with title** on the Block callout page start with the
look that Obsidian and the theme give a callout. That look changed in Obsidian 1.16, and a
theme can change it too, so no number for it is written in the code. `naturalBlockLook.ts`
draws a callout out of sight, in the window of the notes, and measures it.

It measures only after the page asked for the look. From then on the signature has it too, so
the page follows when the user changes the theme.

## When the page is drawn again

Many things can change what the page shows: a new callout, an icon that finished
downloading, a sync from another device. Each one asks `TreeUpdater` for a redraw.

`TreeUpdater` is careful:

1. It waits for the next frame, so ten changes cause one redraw.
2. It compares a **signature** (a text built from everything the page shows). If the
   signature did not change, it does not redraw.
3. It waits while the user is dragging, typing in a field of the settings, or has a list or
   a menu open. A redraw would close the menu, or take the slider from under the finger.
   After one minute it stops waiting, in case something looks busy and is not.

> [!IMPORTANT]
> If you show something new on the page, add it to the signature in
> `declarativeSettings.ts`. Without that, the page does not notice the change.

## Rules for a `render` row

Obsidian can call your function many times for the same row. To redraw, it runs the
row's cleanup, empties the row, and calls the function again.

- **Return a cleanup** for anything you add outside the row's own controls, such as a
  listener.
- **Do not remove visible things in a cleanup.** It also runs when the user leaves the
  page, while the page is still sliding away. They would see it disappear.
- **Wrap the function in `guardRender()`.** Obsidian does not catch errors here. One
  error would stop the rest of the page from being drawn.
- **Never keep `plugin.settings` in a variable.** A sync replaces the whole object.
  Read it each time.

Some parts must survive a redraw: the live preview, or the saving notice in the middle
of a restore. Build them with `ctx.parts.mount(id, parent, create)`. It builds the
part once, and later puts the same element back. A part whose row is gone is thrown away only
after the page has finished sliding out.

## Rules for the tree

- **Give every row and box an `id`, and never change it.** Two neighbors with the same
  key confuse Obsidian. Version 1.13 does not read the `id` and takes the name as the key. So
  `toObsidianItems()` adds a character that cannot be seen to the name of the second of two
  callouts that are called the same.
- **`disabled` is only a look.** The Delete key, dragging and Alt+↑/↓ still work on a
  disabled list. Wrap every callback in `refuseWhilePaused()` too.
- **A row with only a description is not drawn.** It needs a name, a control or a
  `render`.
- **Hidden rows are still in the DOM.** `:first-child` in CSS counts them.
- **`visible` counts during a search too.** From Obsidian 1.16, a row in a list with a
  search shows only when it is `visible` *and* `match` accepts it. Older versions ask only
  `match` while the user searches. So both must give the right answer. See
  `noMatchesRow()` in `calloutPages.ts`.
- **Do not guess where Obsidian puts a page.** From 1.16, sub-pages are no longer inside
  the parent of `containerEl`. To watch the main page and all its sub-pages, use
  `contentAreaOf()` in `declarativeSettings.ts`.
- **An error while the tree is built would stop the whole plugin from loading**,
  because Obsidian asks for the tree at startup. `buildTreeSafely()` catches it and
  shows one row with an explanation.

## Pages that are built late

A page can have `items` or a `page()` function.

| | `items` | `page()` |
| --- | --- | --- |
| Built | Together with the whole tree | When the user opens it |
| In the settings search | Yes | No, only the row that opens it |
| Redrawn by Obsidian | Yes | No |

Most pages use `items`. **Built-in callouts** and **Callouts from your theme** use
`page()`: they would fill the search with callouts the user did not make, and make every
redraw slower. They have a `TreeUpdater` of their own. **Icon libraries** and **Restore
an earlier version** use `page()` too, because they read files first. They have no
`TreeUpdater`.

## Opening and closing

The objects behind the page live as long as the plugin does. But some work belongs to
one visit: one version in the history for all the changes, a check for a missing
language, a fresh look at the icon files.

There is no "opened" event, so a hidden row in the first box does this job. Its
`render` runs each time the page is shown, and the first run starts the visit.
`hide()` ends it.

> [!NOTE]
> A visit can end in the same moment as it begins. "Open the settings of this plugin" first
> opens the tab that was open last, and then the tab that was asked for. If both are ours, two
> visits begin. So what the user would notice twice, like a message, waits until the visit
> lasts.

## Going to a row

`ctx.jumpTo(rowId, fromKeyboard, pagePath?)` opens the right page, scrolls to a row
and flashes it. The notices use it, and so does **Duplicate**. The row has to be
registered in `ctx.rows`.

## Adding a setting

1. Add the field. The checklist is in [The data model](04-data-model.md).
2. Add the row, in the module of its page.
3. Put its texts in `src/i18n/en.ts`.
4. If it can be reset, compare it with the default and show ↺. See
   [Settings controls](35-settings-controls.md).
5. Test it in a [story in the real Obsidian](46-build-and-test.md#stories-in-the-real-obsidian).
   `settingsMainPage`, `savingPaused` and `obsidianLook` go over every page, so a new row is
   already checked there for ↺, for what it does while saving is paused, and for its buttons.

## Where the code is

| File | What it does |
| --- | --- |
| `settings/SettingsTab.ts` | The tab Obsidian knows; reads and saves controls |
| `settings/declarative/declarativeSettings.ts` | Signals, the signature, the visit |
| `settings/declarative/settingsTree.ts` | The order of the main page |
| `settings/declarative/treeUpdater.ts` | When to redraw |
| `settings/declarative/controlBinding.ts` | Saving a control safely |
| `settings/naturalBlockLook.ts` | How a callout looks without the plugin |
| `settings/declarative/persistentParts.ts` | Parts that survive a redraw |
| `settings/declarative/rowParts.ts` | Ready-made rows |
| `settings/declarative/types.ts` | The types of rows and boxes |

The other files in `settings/declarative/` are one page or one box each.
