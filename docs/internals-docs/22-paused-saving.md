# When saving is paused

Sometimes the settings file is missing or broken. If the plugin saved at that
moment, it could replace the user's real settings with whatever is on the screen.
So it **pauses**: it writes nothing until it is safe again. The code calls this a
*frozen* writer.

## Why it pauses

| Reason | What happened |
| --- | --- |
| `missing` | The file is gone, but this device had settings before. |
| `unreadable` | The file is there, but it is broken, half-synced or cannot be opened. |
| `newer-version` | A newer version of the plugin wrote it. |
| `recovery-read` | This device's recovery copy cannot be read. |
| `backup` | At launch, a safety backup was needed before merging, and it could not be saved. |

A first launch also starts paused, but silently. Once the layout is ready the
plugin looks for the file again. If it is still not there, this really is a new
install and saving is allowed.

## What launch does

| The file | This device | Result |
| --- | --- | --- |
| Good | Any | Load it, together with changes that only reached the recovery copy. |
| Missing | Had settings before | Pause. Show the recovery copy. |
| Missing | Never had settings | A new install. Show the built-in callouts, and hold saves back until the layout is ready and the file is still missing. A change the user made meanwhile is saved then. |
| Broken | Any | Pause. Show the recovery copy. |
| From a newer version | Any | Pause. Show what can be read. |

If loading fails in a way nobody expected, the plugin still starts. It pauses and
shows the built-in callouts, and the file is not touched.

## What the user sees

- On a computer, an item in the status bar. On a phone, a message that stays.
- A banner at the top of the settings, with the cause and the way out.
- Settings that can be read but not changed.

## Ways out

Often it fixes itself: the file arrives, the plugin loads it, and saving goes on.
While the file is missing or unreadable the plugin looks again every minute.

Otherwise the banner has a button:

| Button | When | What it does |
| --- | --- | --- |
| **Restore these settings** | The file is missing and the device has a copy | Writes the settings on the screen as a new file. |
| **Create settings file** | The file is missing and there is nothing to restore | The same, starting from the built-in callouts. |
| **Replace settings file** | The file is broken in a way that waiting cannot fix | Keeps an exact copy of the broken file, then writes a new one. |
| **Discard recovery copy** | The recovery copy cannot be read | Keeps an exact copy of it, then makes a new one. |
| **Try again** | Whenever the first two are not shown, also beside the other two | Checks the file again. |

The buttons that write the settings file check it once more first. If a good file has
arrived, it is loaded and nothing is replaced. **Discard recovery copy** checks the
recovery copy instead.

### Why the file cannot be read

`inspectSettingsFile()` looks at the raw text and names the cause: still
downloading, empty, Git conflict markers, damaged, mixed by a sync service, or
entries the plugin cannot use. The banner shows this cause.

One cause is harmless. When a sync service mixed two versions of the file, the
settings inside are fine and only the sync data is wrong. Replacing the file then
keeps all of them.

## In your code

An action that deletes, imports, or changes notes must ask first:

```ts
if (blockedWhilePaused(plugin.settingsWriter)) return;
```

It tells the user why nothing happens. Ask again after a dialog closes, because
saving can pause while a question is open.

In the settings tab, use both helpers from `pausedGuards.ts`.
`disabledWhilePaused` makes a row look disabled. `refuseWhilePaused` wraps the
callback, because in a disabled list Obsidian still allows dragging and the
Delete key.

The banner's text and buttons are chosen together in `saveStatusCopy.ts`, so the
text never names a button that is not there. Keep it that way.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/settingsBoot.ts` | What launch does |
| `src/manager/pausedRecheck.ts` | Looks again every minute |
| `src/manager/settingsDiagnosis.ts` | Why the file cannot be read |
| `src/manager/settingsRecoveryActions.ts`, `settingsRecoveryService.ts` | The buttons |
| `src/settings/saveStatusBanner.ts`, `saveStatusCopy.ts` | The banner |
| `src/settings/pausedIndicator.ts` | The status bar item and the message on a phone |
| `src/settings/pausedGuard.ts`, `declarative/pausedGuards.ts` | The checks for your code |
