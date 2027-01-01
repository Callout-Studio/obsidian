# Publish to the web

Obsidian Publish, Quartz and Digital Garden turn notes into a website. They do not run
Obsidian plugins. So on the site, `## [!tip] Title` stays plain text, and a callout the
user made looks like a simple note.

**Publish to the web** fixes that. The plugin writes the user's callouts into a file in
the vault, and the site uses this file. This page is about the vault side.
[Callouts on a website](44-web-targets.md) is about the site side.

## What each service gets

| Service | What the plugin writes | What the user does once |
| --- | --- | --- |
| **Obsidian Publish** | A block in `publish.js` and one in `publish.css` | Sets up a custom domain, for heading and inline callouts |
| **Quartz** | The note `callout-studio-quartz.md` | Installs our Quartz plugin in the site |
| **Digital Garden** | The note `callout-studio-web.md` | Installs our garden plugin in the site |

Obsidian Publish runs `publish.js` only on a site with a custom domain. `publish.css`
works everywhere, so block callouts are fine without one.

Quartz and Digital Garden get a **note**, because a note is the only thing that every way
of publishing carries from the vault to the site.

## The snapshot

All three get the same data, from `buildWebBundleData()`:

- every built-in callout, and every callout the user has: ID, name, other IDs
- the icons, as finished SVG
- the stylesheet
- which roles are turned on, and the fallback callout

> [!IMPORTANT]
> The snapshot never looks at the active theme. The theme is not on the site. And if it
> did look, two devices with different themes would keep replacing each other's files.

For the same reason, there is no date and no language in the files. The same callouts
always give the same bytes.

## The panel

The user sets this up in a panel in the right sidebar. It opens from the settings
(**Website**) or with the command **Publish to the web**. It is a panel and not a settings
page, because most steps are done in other windows, and the panel stays open next to them.

- **The user chooses the service.** The plugin only guesses, and marks its guess
  **Suggested**.
- **Nothing is written before the user presses the button** in the first step.
- **Steps have no check marks.** Most of them happen outside the vault, where the plugin
  cannot see if they are done. If it does see a problem, it says so in the step.
- **Buttons open other plugins** where possible, such as Digital Garden's Publication
  Center. These are not public APIs. So each one is checked every time the panel is drawn,
  and if it is missing, the step explains in words what to do.
- **The panel follows the vault.** If the note is deleted, the step offers to create it
  again.

On a phone or tablet the sidebar is a drawer on top of the notes, so the panel does three
things in another way:

- **It gets out of the way.** When a button opens a tab, such as the note or Digital Garden's
  Publication Center, the drawer closes. A note that was just created opens behind the drawer,
  so the steps stay on the screen.
- **A "?" becomes a sentence.** Obsidian shows no tooltips for a finger.
- **Quartz's plugin needs a computer.** Instead of the terminal steps there is one line that
  says so. Everything else in the panel works.

## Keeping the files up to date

After the first time, the user does not have to think about it. `WebAutoUpdate` checks the
files two seconds after the last change, and once at launch.

It is careful:

- It never creates a file. **Deleting the file is how the user stops the updates.**
- It never replaces a block that the user edited.
- It does nothing while saving is paused. The callouts in memory may not be the real ones.
- It waits while an icon is still downloading. Otherwise the site would get a placeholder.
- It does not write when nothing changed.

The two notes are an exception to the second rule: their text is replaced even if it was
edited. They hold only our data. If the data itself was edited, the site cannot read it,
and the next check repairs it. Any other edit stays until the callouts change. The
note's properties belong to the user and never change.

## Two devices

The files sync, so every device could write them. But a device may have other callouts, or
an older version of the plugin. Two such devices would replace each other's files forever.

The rule that prevents it: **a device replaces a file only if the file is as this device
left it.** Each device remembers a hash of what it wrote. Any other content came from
another device and is left alone. The panel then says *Written on another device*, and
**Update now** takes over.

Two devices with the same callouts write the same bytes. So both recognize the file, and
either one can update it.

## Writing by hand

The button in the panel may do more than the automatic update. It creates missing files.
If our block was edited, or the user has another note with our note's name, it asks once.
If the answer is no, nothing is written at all.

| What the panel sees | Meaning |
| --- | --- |
| `missing` | No file yet |
| `current` | Up to date |
| `stale` | The callouts changed since, a Publish block was edited, or one of the two files is missing |
| `edited` | The note was changed, and the site cannot read it |
| `elsewhere` | Another device wrote it |

## Guessing the service

`detectService.ts` looks only inside the vault: files such as `publish.css` or
`quartz.config.yaml`, plugins that are turned on, notes with `dg-publish`. Some signs are
strong and some are only hints.

The guess is used for the **Suggested** mark, the order of the services, and a one-time
offer on the settings page. For Quartz it also suggests the version, and decides if a
new note goes into the `content` folder.

## Where the code is

| File | What it does |
| --- | --- |
| `src/webPanel/WebPanelView.ts` | The panel |
| `src/webPanel/webPanelCopy.ts`, `webPanelFrame.ts` | Its texts, and how a step is drawn |
| `src/webPanel/servicePicker.ts` | The list of services at the top |
| `src/webPanel/siteActions.ts` | The buttons that open other plugins |
| `src/ui/sidebarDrawer.ts` | Closes the drawer on a phone or tablet |
| `src/manager/web/webData.ts` | The snapshot |
| `src/manager/web/targets.ts` | The files of each service |
| `src/manager/web/writeTarget.ts` | Decides what to do with each file, and writes it |
| `src/manager/web/autoUpdate.ts`, `fileMemory.ts` | Automatic updates; two devices |
| `src/manager/web/webNoteLocation.ts` | Finds the note, even if it was moved |
| `src/manager/web/webChecklist.ts`, `siteFacts.ts`, `quartzConfig.ts` | The steps, and what the vault says about them |
| `src/manager/web/notePublisher.ts` | Quartz Syncer and Enveloppe |
| `src/manager/web/detectService.ts`, `webOffer.ts` | The guess and the offer |
