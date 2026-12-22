# Overview

Callout Studio lets people create and design callouts in Obsidian. This page is
about how the code is built. Read it first.

## What the plugin does

In Obsidian a callout is a quote with a type:

```markdown
> [!recipe] Pancakes
> Mix, wait ten minutes, fry.
```

Obsidian knows 13 types. The plugin lets the user add more, change the look of all
of them, and use them in three ways:

| Format | How it is written | Who draws it |
| --- | --- | --- |
| Block | `> [!recipe] Title` | Obsidian draws it. The plugin gives it colors and an icon. |
| Heading | `## [!recipe] Title` | The plugin |
| Inline | `Some text [!recipe]` | The plugin |

## The main loop

Almost everything follows one path:

```mermaid
flowchart LR
  A[The user changes something] --> B[CalloutRegistry]
  B --> C[CSSInjector writes the CSS]
  B --> D[data.json is saved]
  C --> E[Open notes show the change]
```

1. **`CalloutRegistry`** holds every callout and all the settings. It is the only
   source of truth.
2. A change in the registry tells the listeners.
3. **`CSSInjector`** builds the whole stylesheet from the registry again.
4. **`SettingsWriter`** saves the data.

So most features only need to change the registry. The rest happens by itself.

## The folders

| Folder | What is in it |
| --- | --- |
| `src/main.ts` | Starts the plugin and connects the parts |
| `src/manager/` | The registry, saving and sync, CSS, theme support |
| `src/editor/` | Live Preview, autocomplete, commands, menus |
| `src/reading/` | Reading view |
| `src/outline/` | Callouts in the Outline panel and in link suggestions |
| `src/usage/` | Finding callouts in the vault |
| `src/portable/` | Converting callouts to plain Markdown |
| `src/icons/` | The icon libraries |
| `src/settings/` | The settings tab and its windows |
| `src/ui/` | Small shared controls, and the brush mascot |
| `src/web/`, `src/webPanel/` | Publishing callouts to a website |
| `src/api/` | The API for other plugins |
| `src/i18n/` | Texts and translations |
| `src/utils/` | Helpers: colors, IDs, import checks, and reading or changing many notes. Most do not need Obsidian. |
| `styles.css` | Fixed styles: the plugin's interface, and the basic shape of heading and inline callouts |

## Five rules

1. **Change callouts only through the registry.** A direct change is not saved and
   not drawn.
2. **Never call `saveData()`.** Use `plugin.saveSettings()`. See
   [Saving settings](20-saving-settings.md).
3. **Compare IDs with the helpers, never with `===` on raw text.** `My Recipe`,
   `my recipe` and `my-recipe` are the same callout. See
   [Callout IDs](05-callout-ids.md).
4. **Ask `registry.themeOwns(def)` before you draw a callout's icon or color.** The
   theme may be drawing it. See [Theme callouts](13-theme-callouts.md).
5. **Put every text the user sees in `t()`.** See
   [Translations](45-translations.md).
