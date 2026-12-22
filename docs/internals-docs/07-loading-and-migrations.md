# Loading and migrations

Users keep their settings for years, and the format changes. This page explains how
old data becomes current data.

## Loading

`registry.load(data)` works in this order:

1. Start empty.
2. Read the settings. A missing or strange value gets its default.
3. Add the 13 built-in callouts.
4. Read the saved callouts on top of them.
5. Repair old data. These are the migrations below.

`data` can be `null`: on a new install, or when the file is missing or cannot be read.
Then the work ends at step 3.

`mergeSavedSettings()` does step 2. It names every setting it knows.

> [!WARNING]
> A setting that `mergeSavedSettings()` does not name is lost at every launch. This
> is the most common mistake when adding one.

## Data from a newer version

A user may use a newer version on another device. If this version does not know a
setting, it must not delete it.

- Top-level fields and settings groups that are unknown are kept as they are, and
  written back. `foreignFields.ts` does this.
- Unknown fields inside a known group are lost.
- If the file says it needs a newer version, nothing is saved at all. See
  [When saving is paused](22-paused-saving.md).

## Migrations

A migration repairs data that an old version wrote. Each one looks at the **data**, not
at the version number. That way it also works for a file that came from sync, a backup
or an import. The one exception is `styleModeMigration.ts`, which also checks that the
version is below 4.

| What it repairs | File |
| --- | --- |
| The old style mode of each callout | `styleModeMigration.ts` |
| Icons saved with old library names | `iconMigrations.ts` |
| A callout named `note\|wide`, with the pipe in its ID | `CalloutRegistry.stripMetadataFromIds()` |
| Two callouts that share an alias, or whose IDs differ only in dashes and spaces | `idCollisionMigration.ts` |
| Two saved palettes that are the same | `CalloutRegistry.consolidateDuplicatePalettes()` |
| Colors that match a saved palette but are not linked to it | `CalloutRegistry.adoptOrphansMatchingPalettes()` |
| Backgrounds that old versions computed by themselves | `CalloutRegistry` |

When a migration changed something, the result is saved once, after loading.

A user is told only when it matters to them, for example when two palettes were
merged. Such a message is shown once.

## Writing a migration

- **Check the data, not the version.**
- **Make it safe to run twice.** The second time must change nothing.
- **Do not guess what the user wanted.** If a value could be a real choice, leave
  it.
- **Report that you changed something**, so the result is saved.
- **Never write to notes.** A migration only repairs the settings.
- Add a test with real old data.

`CURRENT_DATA_VERSION` is written into the file. Only `styleModeMigration.ts` reads the
saved number. Raise it only if older versions of the plugin would damage the new data.
After that they refuse to save until they are updated.
