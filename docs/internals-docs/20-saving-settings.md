# Saving settings

Every write to `data.json` goes through one class, `SettingsWriter`. Its main
rule: never write over a file it has not read.

## How to save

```ts
await plugin.saveSettings();
```

Most code does not even need this line. A change made through
[the registry](06-callout-registry.md) saves by itself.

Never call `plugin.saveData()`. It would skip every check on this page.

## What one save does

1. Build the data from the registry and add the [sync stamps](21-sync.md).
2. Compare it with what the file is known to hold. If they are the same, stop.
3. If this device has no settings file and nothing was really changed, stop. A
   new install creates no file until the first real change.
4. Read the file. If it is not what this device saw last, stop, and load the new
   file instead.
5. Update the recovery copy. If that fails, the save still goes on, and the user
   is told once.
6. Check the file one more time.
7. Write it, read it back and compare. Obsidian's `saveData()` hides write
   errors, so reading back is the only proof.
8. Remember the new content and add it to this device's history.

If more saves are requested while one is running, they share one more save at the
end. It writes the latest state.

## "No error" does not mean "saved"

`save()` also finishes without an error when it wrote nothing: nothing changed,
saving is paused, or the file changed on disk. Before you tell the user that
something was saved, ask:

```ts
if (plugin.settingsWriter.persists(plugin.registry.toSaveData())) {
	showNotice("success", …);
}
```

## Save first, then show

`commit(data, isCurrent, publish)` is for a change that must happen completely or
not at all. It writes `data` first and calls `publish()` only after the file is
safely written. It returns `false`, and changes nothing, when saving is busy or
paused, or when `isCurrent()` says the settings moved in the meantime.

Three actions use it: scanning the vault, duplicating a callout, and restoring an
earlier version.

## Waiting with `hold()`

While the registry is being rebuilt it is only half full. `hold(body)` collects
all save requests during that time and does one save at the end. If `body` throws,
nothing is saved.

## When a save fails

A failure has a reason. The user gets one message for it, which goes away by
itself when saving works again.

| Reason | Meaning |
| --- | --- |
| `write` | The file could not be written. |
| `write-permission` | The device does not allow writing there. |
| `write-space` | Storage is full. |
| `changed` | The file changed while the plugin was working with it. |
| `backup` | A safety backup could not be saved, so the next step was not done. |
| `recovery-write` | The recovery copy could not be saved when an action needed it. |
| `sync-conflict` | Settings from another device conflict with an open callout editor. |
| `missing`, `unreadable`, `newer-version`, `recovery-read` | [Saving is paused](22-paused-saving.md). |

Messages never include file paths or the system's error text.

## When the plugin is turned off

Obsidian does not wait for a plugin to finish. `close()` refuses new saves, lets
a running write end, saves once more if something changed, and then stops.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/SettingsWriter.ts` | The writer |
| `src/manager/settingsWriterHost.ts` | Connects it to the plugin; the only caller of `saveData()` |
| `src/utils/saveGuard.ts` | Step 2: did anything change? |
| `src/manager/settingsGenesis.ts` | Step 3: is this still a new install? |
| `src/manager/staleWriteGuard.ts` | Steps 4 and 6: did the file change? |
| `src/manager/settingsSaveStatus.ts` | The reasons |
| `src/manager/settingsSaveReporter.ts`, `settingsSaveMessage.ts` | What the user is told |
