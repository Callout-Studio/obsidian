# The data

All types are in `src/types.ts`. This page explains the important ones.

## The file

```ts
interface PluginData {
	version: number;                 // CURRENT_DATA_VERSION, now 5
	callouts: CalloutDefinition[];
	settings: PluginSettings;
	iconSvgCache?: IconSvgCacheEntry[];
}
```

`iconSvgCache` holds the drawings of the icons in use, so they work without the
internet. The file also has a sync block, described in [Sync](21-sync.md).

Built-in callouts are saved only if the user changed them. All other callouts are
always saved, except the ones that come from a theme.

## A callout

| Field | Meaning |
| --- | --- |
| `id` | What the user types: `recipe` in `[!recipe]`. See [Callout IDs](05-callout-ids.md). |
| `aliases` | Other IDs for the same callout |
| `displayName` | The name shown in lists |
| `icon` | Which library, which icon, and its style |
| `hideIcon` | Show no icon. The chosen icon is kept. |
| `iconAdjust` | Size and position of the icon, for each format |
| `colorLight`, `colorDark` | The main color |
| `bgColorLight`, `bgColorDark` | The background |
| `bgGradient` | A second color for the background, and optionally for the title |
| `transparentBg` | No background at all |
| `textColorLight`, `textColorDark` | The text inside |
| `paletteId` | The saved palette the colors came from |
| `foldable`, `defaultFolded` | How the callout is written when the user inserts it |
| `builtIn`, `source` | Where the callout came from |
| `customized` | The user edited it |

All colors are `#rrggbb`. Nothing else is allowed, not even `transparent`. That is
why `transparentBg` is a field of its own.

`iconOffsetX`, `iconOffsetY` and `iconSize` are the old form of `iconAdjust`. Read
all of them through `resolveIconAdjust()`.

> [!IMPORTANT]
> For `hideIcon` and `transparentBg`, write `true` or leave the field out. Never
> write `false`. A built-in callout is compared with its original, and `false`
> would count as a change.

### `source`

| Value | Meaning | Saved? |
| --- | --- | --- |
| `builtin` | One of Obsidian's 13 | Only if changed |
| `user` | The user made it | Yes |
| `fallback` | Found in the vault by **Scan for callouts** | Yes |
| `theme` | The active theme draws it, and the user has no such callout | No |
| `plugin` | From old versions of the plugin. New callouts never get it. | Yes |

A `fallback` callout that the user has not edited looks like the fallback callout.
When the user picks another fallback, these change with it.

## Settings

`PluginSettings` holds everything that is not a callout.

| Group | What it controls |
| --- | --- |
| `globalStyle` | Borders, corners and sizes, for each format |
| `blockStyleChosen` | Which of two block styles the user chose, although they look like the default ([more](#chosen-or-left-to-obsidian)) |
| `headingCallouts`, `inlineCallouts` | Which formats are on |
| `contextMenu` | What the right-click menu shows |
| `suggestions`, `autocomplete` | What is suggested while typing |
| `metadataColors` | Colors after the pipe |
| `themeCalloutStyles` | Use the theme's callout styles, or not |
| `iconSources`, `iconLibraries` | Styles, order and visibility of icon libraries |
| `customPalettes` | Saved palettes |
| `userImages` | The user's own images |
| `customCommands`, `disabledFixedCommands` | Commands |
| `fallbackCalloutId` | How unknown callouts look |
| `quickInsertSource` | The filter Quick insert opens with, if this device does not remember one |
| `language` | The interface language |

Some switches are always on and have no control: `autocomplete.enabled`,
`headingCallouts.refCleanTitles` and `headingCallouts.refShowIcon`.

### Chosen, or left to Obsidian

Obsidian and the theme round the corners of a block callout and place its text by
themselves. Until the user chooses something else, the plugin leaves both to them.

In `globalStyle`, a rounding of 4 and an alignment that is off mean "not chosen". They were
the defaults before Obsidian 1.16 changed its own look, so every older `data.json` has them.
When the user really chooses one of these two values, `blockStyleChosen` says so.

Do not read the two fields directly. Use `src/utils/blockStyleChoice.ts`, where "not chosen"
is `null`.

## The 13 built-in callouts

They are in `src/defaultCallouts.ts`, copied from Obsidian. The user can change them but
not delete them. Obsidian's own aliases of them cannot be deleted either. If old data is
missing one, a reset brings it back.

## Adding a setting

1. Add it to the type in `types.ts`.
2. Give it a default in `DEFAULT_SETTINGS`, in `constants.ts`.
3. Read it in `mergeSavedSettings()`. **Without this line it is lost at every
   launch.**
4. Add the control in the [settings tab](35-settings-controls.md).
5. Add it to the [version comparison](23-backups-and-version-history.md).
