# Import and export

There are four ways to take callouts out of the plugin, and they do different things.

| | For | Holds | More |
| --- | --- | --- | --- |
| **Backup** | Another vault that has the plugin | Every callout and setting | This page |
| **CSS snapshot** | A vault without the plugin | The style of block callouts | [The CSS exports](42-css-snippet-export.md) |
| **CSS for other apps** | Another app that shows Markdown | The look of all three roles | [The CSS exports](42-css-snippet-export.md#other-apps-how-a-note-gets-its-callouts) |
| **Website files** | A published site | All three roles, for one service | [Publish to the web](43-publish-to-the-web.md) |

Only the backup can be imported again, and only it can bring everything back.

## The backup file

`registry.exportToJSONv2()` makes it, and the user [saves it](#handing-over-a-file) as
`callout-studio-export.json`:

```json
{
  "format": "callout-studio",
  "formatVersion": 2,
  "callouts": [],
  "settings": {}
}
```

- `callouts` has the user's callouts, and the built-in ones that were changed.
- `settings` is the whole settings object, with palettes, images and commands in it.
- Drawings from icon libraries are not in the file. After an import, the plugin downloads
  the ones it needs.

Very old backups are just a list of callouts, with nothing around it. Import still
accepts them.

### Handing over a file

`downloadText()` gives the user a text file: this backup, or one of
[the two files for other apps](42-css-snippet-export.md#other-apps-how-a-note-gets-its-callouts).

- **On a computer** it is a download. A window asks where to save it.
- **On a phone or tablet** a download does nothing, and gives no error. There the plugin calls
  `adapter.exportTextFile()`, which Obsidian made for exporting a table. It writes the file to a
  temporary folder and lets the system open it, so the user can save it or send it on.

That function is not part of Obsidian's official API, and older versions do not have it. Then the
user gets a notice that says to update Obsidian, or to use a computer.

> [!NOTE]
> `emulateMobile` does not show this. Obsidian is then still an app on a computer
> (`Platform.isMobileApp` is false), and downloads work.

## Importing, step by step

`processImportedJSON()` in `backupImport.ts` does it:

1. **Check the size**, before reading the text as JSON.
2. **Check everything in the file.** It does not stop at the first problem.
3. **Tell the user.** If there are problems, the import report lists them. If not, a
   short question says how many callouts will be added and replaced.
4. **Save a backup** of the current setup. No backup, no import.
5. **Add the callouts**, in one `batch()`.
6. **Add the settings.**
7. **Save**, and check that the file was really written. If it was not, the user is told.
8. **Download missing icon drawings**, only for callouts that show an icon.

## How the file and the vault are combined

| What | What happens |
| --- | --- |
| A callout with a new ID | It is added |
| A callout with an ID the vault has | It gets the whole look from the file |
| Palettes, images, commands | Merged. Nothing the user has is deleted. |
| Any other group of settings | Replaced, but only if the file has it |

Three details matter here:

- **"The whole look" includes missing fields.** If the file has no background for a
  callout, then after the import the callout has none either.
- **The vault's extra IDs stay.** Notes may use them, and an import does not change
  notes.
- **Palettes also match by name.** A palette called *Blue 2* in the file takes the place
  of *Blue 2* in the vault, and the callouts linked to it follow.

> [!WARNING]
> A new setting that is a list the user builds must be merged too. Add it to
> `LIST_GROUPS` and merge it with `mergeById()`. Otherwise, the list in the file would
> replace the user's whole list.

## What is checked

A file can come from anywhere, so nothing in it is trusted.

**Size.** At most 16 MB, 32 levels deep, 50,000 values, and 1,000 entries in one list.
These limits are in `importLimits.ts`, and every importer uses them.

**Content.** There are two kinds of problems:

| Kind | What happens | Example |
| --- | --- | --- |
| Error | This callout is skipped | The ID has a `\|` in it |
| Warning | One value is dropped or fixed, and the callout is imported | The icon does not exist |

An ID may not contain `|`, brackets, tabs or line breaks, and has at most 200 characters.
The `|` is refused and not cut off: `note|purple` without its end is `note`, and the
import would then repaint the real Note callout.

> [!NOTE]
> Spaces, quotes and backslashes are allowed in an ID. So any code that puts an ID into
> CSS must escape it.

## When you add a field to a callout

1. Add it to `KNOWN_FIELD_MAP` in `importFields.ts`. TypeScript gives an error until you
   do.
2. In `importEntry.ts`, check its value and copy it into the new callout. A field
   that is not copied there is lost.
3. If it is optional, add it to `calloutFields.ts`. There a missing value clears the old
   one. TypeScript gives an error until you do.

`tests/exportRoundTrip.test.ts` exports a vault, imports it into an empty one, and
compares the two.

## Where the code is

| File | What it does |
| --- | --- |
| `src/settings/ExportFormatModal.ts` | The export window |
| `src/utils/downloadText.ts` | Handing over a file, on a computer and on a phone |
| `src/settings/ImportSourceModal.ts` | The import window |
| `src/settings/sections/backupImport.ts` | Importing a backup, start to end |
| `src/utils/importLimits.ts` | The size limits |
| `src/utils/importValidator.ts` | Checking a file |
| `src/utils/importEntry.ts`, `importFieldChecks.ts`, `importFields.ts` | Checking one callout of it |
| `src/settings/ImportReportModal.ts` | The report of problems |
| `src/utils/importedCallout.ts` | Adding or replacing one callout |
| `src/utils/mergeById.ts`, `mergePalettes.ts` | Merging lists |
