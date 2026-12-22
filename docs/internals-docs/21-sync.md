# Sync

Several devices write the same `data.json`. A sync service moves whole files and
does not know what is inside them. So the plugin merges the changes itself.

## The short version

1. Notice that the file may have changed.
2. Read it, and make sure it is complete.
3. Merge it with what this device has.
4. Back up everything the merge would replace.
5. Load the result, and save it if it is different from the file.

## Noticing a change

| Signal | Why it is needed |
| --- | --- |
| Obsidian calls `onExternalSettingsChange()` | The normal way on a computer. |
| The app returns to the front | A phone may never report a change made by another app. |
| Shortly after launch | Obsidian starts reporting changes only after all plugins have loaded. |
| Once a minute | Only while saving is paused because the file is missing or unreadable. |
| Before every save | The last safety check. See [Saving settings](20-saving-settings.md). |

Obsidian reports a change only when the file's modified time is newer than the
last one it saw. A sync service that keeps an old modified time is caught by the
other signals.

All signals go into `ReloadQueue`, which does one load at a time. It waits while a
callout editor or a preview is open, or while a save is running. If the file
cannot be used, it tries again after 250 ms, 750 ms and 2 seconds.

## Reading the file

`readSettingsFile()` has three answers: *loaded*, *absent* or *unreadable*.
Obsidian's `loadData()` returns nothing both for a missing file and for a broken
one, so the plugin also asks whether the file exists. A file that does not answer
within 20 seconds is unreadable.

A file is accepted only if:

- its shape is safe: each callout has the required fields and no ID appears twice
- its sync data matches its content (see the fingerprint below)
- two reads, 150 ms apart, give the same content (at launch one read is enough if the
  file equals the recovery copy)

## Merging

Each value in the settings has a **stamp**: a number and a random id. When a value
changes, it gets a number higher than every number in the file.

- The higher number wins. When two are equal, the ids decide, so all devices
  choose the same winner.
- Callouts, palettes, images, commands and menu items are matched by ID. So a new
  callout on the phone and an edited one on the computer both survive.
- Saved icon drawings are matched by icon. Other lists are one value.
- An icon is one value. Its library, name and style are never mixed from two
  devices.
- A deleted item keeps its stamp. That is how an old device cannot bring it back.

The stamps are in `data.json`, under `calloutStudioSync`:

```json
"calloutStudioSync": {
  "version": 2,
  "stamps": { "[\"callouts\",\"tip\",\"colorLight\"]": [14, "8a1f0c…"] },
  "fingerprint": "0f3c9a1b2d4e5f60"
}
```

The fingerprint is a hash of the content and the stamps together. If a sync
service mixes two versions of the file, the hash does not match, and the file is
not used.

### A new device must not win

A device that has not received the file yet looks like a new install, full of
default settings. Those defaults must never replace real settings. So a default
value gets no stamp. Older versions did stamp them; when such a default wins by
accident, the merge takes the other device's value instead.

### Conflict copies

Some services leave a second file next to `data.json`. Two kinds are read and
merged in:

- `data.sync-conflict-<date>-<time>-<device>.json` from Syncthing
- `data (Conflicted copy <device> <time>).json` from Obsidian Sync

A copy is used only if it has valid sync data. Merging does not change it or delete it.
Other stray copies are not merged, but [version
history](23-backups-and-version-history.md) lists them.

## Loading the result

`tryAdoptExternalSettings()` does this part. Before it replaces anything it saves
a backup, and it reads the file once more. If the file or the user's settings
changed in the meantime, it stops and the queue tries again.

Then it loads the merged settings into the registry, and refreshes the theme
readings, the commands, the open notes and the settings tab. If a change on this
device was not saved yet and lost to the incoming one, a message says where to
find it.

## If you change the format

- **Only add fields.** Older versions read the same file. Never give an existing
  field a new type or meaning.
- **Raise `CURRENT_DATA_VERSION` only when you must.** Older versions refuse to
  save a file with a higher number.
- **Keep `calloutStudioSync` at version 2.** The reason is the same.
- **Do not store `registry.toSaveData()` with old sync data.** The fingerprint
  would not match. Use `settingsWriter.stamped(data)`.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/reloadQueue.ts` | One load at a time, with retries |
| `src/manager/settingsSettledRead.ts` | Two matching reads |
| `src/manager/settingsFileShape.ts` | The shape check |
| `src/manager/settingsSync.ts`, `syncTree.ts` | Stamps and merging |
| `src/manager/syncFingerprint.ts` | The hash. Never change it: it is stored in files. |
| `src/manager/settingsAdopt.ts` | Backup, last check, load |
| `src/manager/settingsLateArrival.ts` | The checks after launch and on return to the app |
| `src/manager/settingsConflictFiles.ts` | Conflict copies |
