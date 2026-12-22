# Architecture

This page shows how the parts of the plugin talk to each other. If you know where
a change starts and who hears about it, you can find anything else.

## The parts

```mermaid
flowchart TD
  S[Settings tab and windows] --> R[CalloutRegistry]
  E[Editor: commands, menus, autocomplete] --> R
  I[Import] --> R
  Y[Sync] --> R
  R --> C[CSSInjector]
  R --> W[SettingsWriter]
  R --> P[Commands, web files, Reading view]
  C --> N[Notes, previews, PDF]
  W --> D[data.json]
```

- **`CalloutRegistry`** keeps the callouts and the settings in memory.
- **`CSSInjector`** turns them into a stylesheet.
- **`SettingsWriter`** saves them.
- **`IconService`** finds the drawing of an icon.
- **`ThemeFacts`** knows which callouts belong to the active theme.

The plugin class in `main.ts` owns one of each of the first four and connects them.
`ThemeFacts` is inside the registry. The plugin class has no logic of its own.

## Who listens to the registry

`registry.onChange()` tells its listeners after every change. `main.ts` adds four. They
run in this order, after a small one in `themeCalloutsOff.ts` that switches the theme's
callout styles off or on:

1. Custom commands. A renamed or deleted callout changes the command list.
2. The stylesheet, then the Outline panel, then saving.
3. Reading view. It draws an open note again when a callout in it was added, deleted or
   given another ID, when its icon was hidden or shown, or when the theme took it over
   or gave it back.
4. The website files, if the user publishes to the web.

Open screens, such as the settings tab, also listen while they are open.

A listener gets `{ persists }`. It is `false` when only facts about the theme
changed, and then nothing is saved.

## How a change reaches the notes

There are two different cases.

**Only the look changed**, for example a color. The CSS changes, and the browser
does the rest. No note is drawn again.

**The elements must change**, for example an icon, a name, or a callout that no
longer exists. Then the plugin has to rebuild elements in each open note:

| Where | How |
| --- | --- |
| Live Preview | `refreshAllCalloutEditors()` asks each editor to rebuild its callouts. |
| Reading view | `paintIcons()` fixes icons and names. A bigger change draws the note again. |
| Outline and link suggestions | `OutlineDecorator` and `LinkSuggestDecorator` |

## Where logic goes

- **Code that does not need Obsidian** goes in `src/utils/`, or in a small file
  beside its feature. It is easy to test.
- **Code that needs Obsidian** stays thin and calls the first kind.
- **`main.ts`** only creates objects and connects them.

Many modules do not take the whole plugin. They take a small interface with only
what they need. A test can then pass a simple object.
