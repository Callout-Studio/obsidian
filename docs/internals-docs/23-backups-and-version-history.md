# Backups and version history

The plugin keeps earlier versions of the user's setup in three places. The settings page
**Restore an earlier version** lists the history and the backups, but not the recovery
copy.

## Three places

| | Recovery copy | History | Backups |
| --- | --- | --- | --- |
| **Where** | On this device | On this device | In `backups/`, so they sync |
| **What** | The last accepted settings | The 10 newest different setups | Copies of setups that were about to be replaced |
| **When** | Before every save and after every load | After every save and load | Before sync, a restore, a reset, an import or a repair replaces something |

### The recovery copy

There is one, and it has the [sync stamps](21-sync.md) too. At launch it is
merged with the file, so a change that did not reach the file is not lost. If the
copy cannot be saved, saving the settings still goes on.

### The history

- It holds at most 10 setups and 24 MB. The newest one always stays.
- All the changes made in one visit to the settings are one version. After 15
  quiet minutes, the next change starts a new one.
- The same setup is never stored twice.

### The backups

- A backup is read back after it is written. If that fails, the action that
  needed it does not happen.
- If a copy of the same content already exists, it is used again.
- Each device keeps its own 10 newest backups. It leaves other devices' backups
  alone, unless a device has saved none for 90 days. Then only its newest stays.
- Backups from version 2.14 and earlier have no device in their name. They are
  deleted after 90 days.
- The `.txt` copies of broken files are never deleted.

## The version list

`SettingsRecoveryService.listVersions()` reads the history, the backups, and
stray copies of the settings file such as `data 2.json`. Copies with the same
content become one version.

A version is named after the reason it was kept, for example *Changes saved* or
*Before an import*.

## Restoring

1. Load the newest settings file, so nothing newer is replaced by mistake.
2. Back up the current setup. No backup, no restore.
3. Save the chosen version with `commit()`.

A restore is a new edit with the newest stamps, so all devices follow it. That is
also why copying an old file over `data.json` by hand does not work: the newer
stamps on the other devices win, and the old file is merged away.

Deleting a version removes every copy of it that this device can reach. The
history on other devices is not affected.

## Comparing

The eye button opens **Version details**. It shows only what would change,
grouped like the settings page.

- `setupDetails()` finds the differences. Callouts, palettes, images and commands
  are matched by ID.
- `recoveryReport()` sorts them into sections.
- `recoveryComparisonTable.ts` draws them.

The previews are drawn only from what that version saved. They never use the live
stylesheet or today's icon libraries.

Changes nobody made on purpose, such as the last icon category, are left out. The
list of these is `INCIDENTAL` in `settingsGenesis.ts`.

## Reset everything

**Reset everything** first lists what would be deleted and what would go back to
its default. Then it saves a backup, resets the registry and saves. Without a
good backup it does nothing.

## When you add a setting

- Add it to its section in `recoverySections.ts`, and to `HANDLED_GROUPS` there if
  it is a new group.
- Give it a label in `recoveryDetailFields.ts`.
- Add it to `resetInventory.ts` if a reset changes it.

A group that nobody added is still shown, under *Other settings*, with its raw
name.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/settingsCheckpoint.ts` | The recovery copy |
| `src/manager/settingsHistory.ts` | The history |
| `src/manager/settingsBackup.ts`, `versionLabels.ts` | The backups and their reasons |
| `src/manager/settingsRecoveryService.ts`, `setupVersions.ts` | The list, restoring, deleting |
| `src/manager/setupDetails.ts`, `setupDifference.ts` | What is different |
| `src/settings/declarative/versionHistoryPage.ts`, `versionRow.ts` | The page |
| `src/settings/SettingsRecoveryDetailsModal.ts`, `recovery*.ts` | The details window |
| `src/settings/resetEverything.ts`, `resetInventory.ts` | Reset everything |
