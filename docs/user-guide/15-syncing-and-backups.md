# Syncing & backups

Your setup is stored in Obsidian's plugin settings.

A synced vault can carry it between devices, but only if your sync service includes the vault's configuration folder. See [Use a synced vault](#use-a-synced-vault).

## Export a complete backup

Click **Export…** in the settings and choose the **Callout Studio backup**.

![The Export as window: a Callout Studio backup, a CSS snapshot, or CSS for other apps](../../assets/user-guide/export-format.svg)

It saves your whole setup as one JSON file: callouts, color palettes and settings. Use it with **Import** to restore your setup, or to move it to another vault.

- Keep the file outside the plugin folder.
- Don't rename it to `data.json`. The formats differ.
- It exports what you see now, even while saving is paused.
- It does not appear in Version history. It is a copy you keep yourself.
- On a phone or tablet, only a recent version of Obsidian can save it.

Importing a backup updates matching entries and keeps your other palettes. See [Import a Callout Studio backup](14-import-export-and-sharing.md#import-a-callout-studio-backup).

**Import**, **Reset everything** and deleting a callout are unavailable while saving is paused.

## Version history

Callout Studio saves earlier versions of your setup by itself.

Open **Settings → Callout Studio**, scroll to **Danger zone** and choose **Restore an earlier version**.

![A timeline of earlier versions, each with a time, a name and a Restore button](../../assets/user-guide/version-history.svg)

Versions are listed newest first, grouped by day. Each one shows:

- **The time** it was saved.
- **A name** that says why it was saved.
- **How it differs** from your current setup.

Each version has three buttons: **View details**, **Delete** and **Restore**.

### One list of versions

You pick the setup you want, without caring where it is stored.

Identical copies show as one version. The list can hold more than ten, because it combines copies from this device, from the [backups folder](#automatic-backups) and from extra files a sync service left behind.

A version in the list is not proof that it has reached your other devices.

<details>
<summary>Sync copies, and what is not listed</summary>

Callout Studio never deletes a sync service's copies by itself, and puts no limit on them. Deleting the plugin folder can remove them.

Not listed here: the device recovery copy, preserved unreadable files, upgrade archives, and backups you [exported yourself](#export-a-complete-backup).

</details>

### What the automatic names mean

- **Changes saved:** a change you made on this device.
- **Loaded from the settings file:** settings this device didn't have yet, usually from sync.
- **Restored from version history:** a version you restored.
- **Settings file repaired:** a missing or unreadable file was replaced.
- **Before changes from another device:** your setup before incoming changes replaced or removed some of it.
- **Before restoring a version**, **Before Reset everything**, **Before an import:** your setup just before that action.
- **Before the settings file was repaired:** this device's recovery copy.
- **Automatic backup:** saved by Callout Studio, reason unknown.
- **Sync copy:** found only in a sync service's extra files.

The names can't be edited.

### Restore a version

Click **Restore**. You are asked first.

![The question before restoring a version](../../assets/user-guide/restore-confirm.svg)

Your current setup is saved as a version, then the chosen one becomes your setup on every synced device. Changes from another device that hadn't arrived yet are kept.

**Restore** is dimmed while saving is paused, and for a version identical to your setup.

### Delete a version

Click the trash button. You are asked first.

This removes the copies this device can reach, and can't be undone. It never changes your current setup.

<details>
<summary>More about deleting</summary>

If files are involved, the question warns that deleting them may sync to other devices. Another device's own history can still hold the version.

If a copy can't be deleted, the list shows what remains. Deleting works on unreadable versions and while saving is paused, because it never touches your settings file.

</details>

### View a version before restoring it

Click the eye button to see what restoring would change. This only reads: nothing is restored or saved.

![The version details window comparing current and earlier callouts side by side](../../assets/user-guide/version-details.svg)

The changes are grouped like the settings page. Each table shows **Current setup** beside **After restoring this version**.

- **Yellow** is changed, **green** is added and **red** is removed.
- Colors, icons and borders are drawn, not written as codes.
- Previews of affected callouts use the current light or dark mode.

<details>
<summary>How to read the comparison</summary>

Sections follow the settings page: **My callout types**, **Built-in callouts**, **Default fallback callout**, **Saved color palettes**, **Custom Icons** and **Icon picker defaults**, the global style, **Context menu**, **Commands & Hotkeys** and **Language**. Settings from a newer version appear under **Other settings**. Only sections with a difference appear.

Click a section title to fold it. Titles and column headings stay on top while you scroll.

Each numbered row is one thing, such as a callout or a palette, with one line per changed setting. An added one says *Not present in the current setup*, and a removed one says *Removed when this version is restored*. Resetting a built-in callout counts as a change, not a removal.

A global style change appears once, with a sample in each style.

The window may show more changes than the list's count, because one settings group can hold several. Internal bookkeeping is not compared. The comparison is made when you open the window.

Previews don't recreate an older theme or your notes. Missing artwork shows a placeholder and is not downloaded.

An unreadable version shows **Comparison unavailable** and can't be restored. A version equal to your setup says **Same as your current setup**.

The comparison can include your callout names, commands and pictures, so check it before sharing.

</details>

### How much device history is kept?

This device keeps up to **ten** recent, different setups in Obsidian's app storage, outside the vault. It is **not synced**.

One visit to the settings adds one version, however many changes you make. A change made elsewhere, such as from a command, adds its own.

<details>
<summary>Exactly when a version is added or removed</summary>

A setup is recorded after a save, or when this device accepts settings from the vault. Going back to an earlier setup refreshes its date instead of adding a copy.

A settings visit's version is updated with each change. It ends when you close the settings or switch tabs, after 15 quiet minutes, when you restore a version, or when settings arrive from another device. If you undo everything before leaving, nothing is added.

History has a budget of about 24 MiB. Large pictures or icon artwork can mean fewer old versions. The newest is always kept.

Old versions are cleaned up at startup and whenever a setup is recorded. If storage fails, it tries again later.

Uninstalling the plugin doesn't delete this storage. Clearing Obsidian's app data, or the system freeing app storage, can.

</details>

## Automatic backups

A copy of your setup is saved to the `backups` folder before anything that could lose it:

- Incoming changes from another device that remove or replace something.
- Restoring a version, or **Restore these settings**.
- **Reset everything**.
- Any import.

The folder is usually `.obsidian/plugins/callout-studio/backups/`. Each device keeps its **ten newest** copies.

> [!IMPORTANT]
> This folder syncs only if your service includes it, and deleting the plugin folder deletes it. Keep an exported backup somewhere else too.

To bring one back, use [Version history](#version-history).

<details>
<summary>How copies are saved and cleaned up</summary>

Each copy is checked after saving, and an identical copy is reused. The reason for each copy is kept in a small `labels-….json` file beside it.

Cleanup runs at startup and when a backup is saved or reused. Copies needed together for a recovery come first, and may briefly pass ten.

Copies from other devices are left alone while those devices still make backups. If a device's newest backup is more than ninety days older than yours, only that newest one is kept.

Backups from version 2.14 or earlier don't name their device. At most ten are kept, and each is deleted ninety days after it was saved.

Never removed automatically:

- `unreadable-….txt` and `recovery-copy-….txt`, exact copies of files that couldn't be read.
- The `labels-….json` files, and files with names Callout Studio doesn't recognize.

So the folder has no fixed maximum size.

</details>

## Recover paused saving

Callout Studio pauses saving when it can't safely use its settings file. This protects your setup from being overwritten.

![The Saving is paused notice for a missing settings file](../../assets/user-guide/saving-paused.svg)

You are told in the status bar (a notice on mobile). Select it to open the settings, where a banner explains what happened and what to do.

Meanwhile the settings can't be changed. You can still view your callouts, export your setup, and browse and delete versions.

### What to do

1. If your setup is still shown, export a **Callout Studio backup** first.
2. Check that the vault is downloaded, sync is running, and the device has space to write. If the file comes back, saving resumes by itself.
3. If it doesn't, follow the banner. Open the case that matches below.

The banner says what is wrong. For example, when sync combined two versions of the file:

![The notice for a settings file that two versions were combined into](../../assets/user-guide/saving-unreadable.svg)

<details>
<summary>The settings file is missing</summary>

If the setup shown is the one you want, click **Restore these settings** and check the confirmation. Callout Studio looks for the file once more, and loads it if it has returned. Otherwise it writes a new one.

With no earlier setup, the button says **Create settings file**.

Uninstalling the plugin on one synced device can remove the file on others. A cloud file that is not downloaded yet looks the same.

</details>

<details>
<summary>The settings file can't be read</summary>

- **Still downloading, or this device can't open it:** wait for sync, then click **Try again**.
- **Empty, damaged, with Git conflict markers, or combined by sync:** click **Replace settings file**. An exact copy of the old file is saved to the backups folder first. If the settings inside are intact, they are kept.

</details>

<details>
<summary>This device's recovery copy can't be read</summary>

Click **Discard recovery copy**. A copy is saved to the backups folder first, and your settings file doesn't change.

</details>

<details>
<summary>The file is from a newer version of Callout Studio</summary>

Update the plugin on this device. Nothing is replaced.

</details>

To go back to an older version, wait until saving resumes, then use [Version history](#version-history).

> [!WARNING]
> Don't copy files into the plugin folder by hand. Other devices merge their newer settings over them. Restoring from Version history reaches every device properly.

<details>
<summary>More about paused saving</summary>

On a missing file at startup, a short notice says your notes are safe. It stays until dismissed or saving resumes. Callout Studio checks for the file every minute, and when you return to Obsidian.

These steps work on desktop and mobile. Each one checks the file again before writing. A failed write leaves saving paused so you can retry. A local save doesn't mean the cloud has finished syncing, so let it finish before editing elsewhere.

If your unsaved changes are replaced by newer ones from another device, a notice tells you, and your version is listed as *Before changes from another device*.

The device recovery copy survives removing the plugin, but not clearing app data. If it can't be updated, for example when storage is full, your settings are still saved and you are told once.

</details>

## Use a synced vault

On a new device, or after reinstalling, **let sync finish before you change anything**. The new device saves no settings file until you change a setting, so its defaults can't replace your setup.

Use one sync service, and check that it includes your configuration folder. Syncing notes alone is not enough. Devices with different configuration folders keep separate settings. See [Obsidian's sync guidance](https://obsidian.md/help/sync-notes).

What to check for your service:

<details>
<summary>iCloud</summary>

- On iPhone and iPad, the vault must be inside **iCloud Drive → Obsidian**.
- On macOS 15 and later, choose **Keep Downloaded** for the Obsidian folder. On macOS 14 and earlier, Obsidian recommends turning off **Optimize Mac Storage**, which affects all of iCloud.
- Deleting a file deletes it on every device. Removing its download is not the same.

More: [Obsidian](https://obsidian.md/help/sync-notes), [Apple](https://support.apple.com/en-ca/104953).

</details>

<details>
<summary>Obsidian Sync</summary>

Check that vault configuration sync is on for each device. Plugin settings sync in their own way, including merging conflicting JSON.

More: [Sync settings](https://obsidian.md/help/sync/settings), [conflicts](https://obsidian.md/help/sync/troubleshoot).

</details>

<details>
<summary>OneDrive, Google Drive and Dropbox</summary>

Keep the whole vault on the device:

- **OneDrive:** **Always keep on this device**.
- **Google Drive:** **Available offline**, or mirroring.
- **Dropbox:** **Make available offline**.

Files that are only in the cloud may be unreachable offline.

More: [OneDrive](https://support.microsoft.com/en-US/onedrive/save-disk-space-with-onedrive-files-on-demand-for-windows), [Drive](https://support.google.com/drive/answer/13401938?hl=en), [Dropbox](https://help.dropbox.com/sync/access-files-offline).

</details>

<details>
<summary>Syncthing, Git and Working Copy</summary>

Let your devices finish exchanging changes. Syncthing can create conflict copies. Git conflicts can leave markers inside the JSON that you need to resolve.

More: [Syncthing](https://docs.syncthing.net/users/syncing.html), [Git](https://git-scm.com/docs/git-merge#_how_conflicts_are_presented).

</details>

<details>
<summary>Remotely Save and LiveSync</summary>

Check configuration folder syncing separately. Remotely Save leaves it out by default and syncs only while Obsidian is open. LiveSync has options for customization and hidden files. Don't combine either with another sync service.

More: [Remotely Save](https://github.com/remotely-save/remotely-save#config-folder--files-and-bookmarks), [LiveSync](https://github.com/vrtmrz/obsidian-livesync).

</details>

Callout Studio can only protect the files Obsidian sees. It can't control what your service leaves out, delays or does on conflicts.
