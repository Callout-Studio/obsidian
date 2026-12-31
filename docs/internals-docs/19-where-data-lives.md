# Where data lives

Almost everything the user makes is in one file, `data.json`. This page lists
that file and every other place where the plugin keeps something.

## In the plugin folder

This is usually `.obsidian/plugins/callout-studio/`. If a sync service syncs
the folder, these files reach the user's other devices.

| Path | What it holds | If it is lost |
| --- | --- | --- |
| `data.json` | All settings: callouts, palettes, commands, the user's images, options, and the drawings of the icons in use. | Saving pauses and the device offers its [recovery copy](22-paused-saving.md). |
| `backups/data-….json` | Copies of the settings, each taken just before something replaced them. | Those versions disappear from the version list. |
| `backups/labels-<device>.json` | Why each copy was taken. A device writes only its own file. | The versions show a general name. |
| `backups/*.txt` | Exact copies of a broken file that was replaced. A person can look at them; the plugin never reads them back. | Nothing. |
| `icon-packs/` | Icon libraries the user downloaded. | Icons already in use still draw. The library must be downloaded again to browse it. |
| `icon-fonts/` | Fonts that draw the Material icons in the icon picker. | They are downloaded again. |
| `translations/` | The interface language the user picked. | The interface is in English until it is downloaded again. |

A device that was upgraded from an old version may also have
`backups/legacy-discovery-v1-….json`. It is a one-time copy of scan results that
old versions kept on the device.

## Only on this device

These never sync. Each one is tied to the vault, so two vaults on one device do
not mix.

| Where | What it holds |
| --- | --- |
| IndexedDB `CalloutStudioRecovery` | The **recovery copy**: the last settings this device accepted. |
| IndexedDB `CalloutStudioHistory` | The 10 newest setups this device had. |
| localStorage `<vault>-callout-studio-local` | The device store, described below. |
| localStorage `<vault>-callout-studio-css-v2` | The last stylesheet, shown for the first moment of the next launch. |
| localStorage `<vault>-callout-studio-theme-claims-v1` | Which callouts the active theme really draws, so it is not measured again. |

Losing any of them never loses the user's settings.

### The device store

`DeviceLocalStore` keeps small facts about the device, not about the setup:

- whether this device ever had settings, so a missing `data.json` is treated as
  a problem and not as a new install
- which one-time windows and messages were already shown
- a random 8-character device id, used in backup file names
- the last icon category, the last emoji skin tone, and the list that Quick insert
  showed last
- the last choices in the *Publish to the web* panel, and hashes of the website
  files this device wrote

## Elsewhere in the vault

| Path | When it is written |
| --- | --- |
| `.obsidian/snippets/callout-studio-custom.css` | No longer. Releases up to 3.3.0 saved a [CSS snippet](42-css-snippet-export.md#the-css-snippet-that-was-removed) there when asked. |
| `.obsidian/snippets/callout-studio-recovery/*.txt` | Once, to keep a copy of a snippet that versions up to 2.5.0 left behind. |
| Website files | When the user [publishes to the web](43-publish-to-the-web.md). |
| Notes | Only when the user picks an action that changes notes, such as Replace or Convert. |

## Rules

**A choice goes in `data.json`. A place goes in the device store.** The color of
a callout is a choice. The icon category that was open last is only a place in
the interface. Every write to `data.json` is a change that all the user's
devices have to sync, so it must be worth it.

**Do not write what did not change.** `WriteMemo` remembers the last text that
was stored, and skips a write of the same text. It updates its memory only after
the write succeeds, so a failed write is tried again.

**Both databases must stay at version 1.** An older version of the plugin cannot open a
newer database. With the recovery copy it would pause saving. With the history it would
show nothing. To store something new, add a field to an existing record or open a new
database.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/settingsFile.ts` | Reads `data.json` |
| `src/manager/DeviceLocalStore.ts` | The device store |
| `src/manager/settingsCheckpoint.ts` | The recovery copy |
| `src/manager/settingsHistory.ts` | The history on this device |
| `src/manager/settingsBackup.ts`, `versionLabels.ts` | The `backups/` folder |
| `src/manager/StartupStyleCache.ts` | The saved stylesheet |
| `src/utils/writeMemo.ts` | Skips writes that change nothing |
