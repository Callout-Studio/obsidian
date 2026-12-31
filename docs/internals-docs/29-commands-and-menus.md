# Commands and menus

There are two kinds of commands: the nine that come with the plugin, and the ones the
user makes. There is also a right-click menu for callouts, and one item in the menu of a note.

## Built-in commands

They are in `src/editor/commands.ts`:

| ID | Name |
| --- | --- |
| `open-settings` | Open settings |
| `create-callout` | Create new callout type |
| `insert-empty-callout` | Insert empty callout |
| `callout-wrap` | Wrap in callout |
| `callout-unwrap` | Unwrap from callout |
| `open-quick-insert` | Quick insert block callout |
| `show-callout-occurrences` | Find callouts |
| `open-publish-to-web` | Publish to the web (not on a phone) |
| `save-copy-for-other-apps` | Save a copy for other apps (only while a note is open) |

> [!WARNING]
> Never change a command's ID. Obsidian saves the user's shortcut by this ID, so a new
> ID means the user loses the shortcut.

The user can turn a command off. It is then removed from Obsidian, not only hidden. The
shortcut comes back when the command is turned on again.

### Adding a built-in command

1. Add the ID to `FIXED_COMMAND_IDS`.
2. Add its name to `FIXED_COMMAND_NAME_KEYS`, and the text to `src/i18n/en.ts`.
3. Add a `case` in `buildFixedCommand`.

TypeScript gives an error if you forget the name key or the `case`. It does not notice a
missing text in `en.ts`. The settings page and translated names work by themselves.

## The user's own commands

On the page **Commands and shortcuts** the user can make a command like *Insert Note
block callout*. It is saved like this:

```json
{ "id": "cc-m3x9k2-a1b2c3", "calloutId": "note", "role": "regular", "action": "insert" }
```

`CustomCommandManager` keeps Obsidian in step with this list. On each change in the
registry, `syncAll()` compares the list with what is registered and fixes the
difference.

- **The ID is random.** It is not made from the callout's name, so it stays the same
  when the user edits the command. The shortcut stays too.
- **Renaming a callout** updates its commands. `syncAll()` cannot see that by itself,
  because the old ID is simply gone. So the editor calls `migrateCalloutId`.
- **A command is never deleted by the plugin.** If its callout is missing, the command
  is only paused. Another device may still send the callout. It works again when the
  callout is back.
- **A theme can pause a command too.** Themes draw only blocks, so a heading or inline
  command for a theme callout has nothing to do.

## The right-click menu

Obsidian has no single event for *right-click on a callout*. So `contextmenu/index.ts`
listens in four places:

1. The `editor-menu` event. This is the main way, and it covers the editor.
2. `Menu.showAtMouseEvent`, for menus that Obsidian or another plugin opens without
   that event.
3. `Menu.showAtPosition`, for menus opened by touch or from the keyboard.
4. The page itself, in reading view. Obsidian shows no menu on a callout's text there,
   so the plugin opens its own.

Numbers 2 and 3 wrap a function of Obsidian. The wrapping is removed when the plugin is
turned off. Each menu gets our items only once.

### Which callout was clicked

`resolve.ts` tries, in this order: a pill, a heading callout, a block callout.

Nested blocks are the hard part. Obsidian draws a callout and everything in it as one
piece. So the code finds the clicked callout in the HTML and then looks for the same
one in the note's text: the same ID, the same depth, the same place in the order.

### The items

Each role has its own list, which the user can sort and hide
(`settings.contextMenu.items`). In reading view, the items that change the note are not
shown.

| Role | Items |
| --- | --- |
| Block | Edit, settings, copy, fold state |
| Heading | Edit, settings, cut, copy and delete section |
| Inline | Edit, settings |

*Edit* becomes *Create* when the callout does not exist yet.

A heading section ends where Obsidian's own fold ends. When the editor cannot tell,
`sectionBoundary.ts` reads the note and finds the next heading of the same or a higher
level.

## The menu of a note

**Save a copy for other apps** is also in the menu that Obsidian has for a file: in the file
explorer, on a tab, and in the note's **More options**. Obsidian has an event for this menu,
`file-menu`, so nothing is wrapped here. The item is there only for a Markdown note, and only
while its command is on. What it saves is in
[CSS for other apps](42-css-snippet-export.md#other-apps-how-a-note-gets-its-callouts).

## Where the code is

| File | What it does |
| --- | --- |
| `src/editor/commands.ts` | The built-in commands |
| `src/editor/CustomCommandManager.ts` | Registers the user's commands |
| `src/utils/customCommands.ts` | Checks and names saved commands |
| `src/editor/contextmenu/index.ts` | Adds our items to menus |
| `src/editor/contextmenu/resolve.ts` | Finds the clicked callout |
| `src/editor/contextmenu/items.ts` | The items |
| `src/editor/contextmenu/sectionOps.ts` | Cut, copy and delete a section |
| `src/manager/otherApps/save.ts` | The item in the menu of a note |
