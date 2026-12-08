# Publish to the web

Obsidian Publish, Quartz and Digital Garden turn your vault into a website. None of them runs plugins, so two things go wrong:

- **Heading and inline callouts** show as the text you typed, such as `[!example]`.
- **Block callouts** are drawn by the site, which knows only Obsidian's own types. Your callouts look like plain notes, and your changes to built-in ones are lost.

Callout Studio fixes both. Your notes stay exactly as they are.

Sharing a single note with Share Note is different. See [Share Note](#share-note).

## Which way for which service

Each service needs its own setup:

- **Quartz** 4 or 5: callouts are drawn while the site is built.
- **Digital Garden:** callouts are drawn while the garden is built.
- **Obsidian Publish:** heading and inline callouts are drawn in the reader's browser.

This matters for readers without JavaScript, for search and for RSS. On Quartz and Digital Garden they see your callouts. On Obsidian Publish they see the text you typed.

Block callouts work the same on all three: the files Callout Studio writes give them your colors and icons.

## Open the panel

Open **Settings → Callout Studio**, scroll to **Website** and click **Set up**.

![The Publish to the web row in the settings, with its Set up button](../../assets/user-guide/website-row.svg)

A panel opens in the right sidebar. You can also run **Callout Studio: Publish to the web** from the Command Palette.

**On a phone** there is no **Set up** and no command: set it up on a computer or tablet. The files then stay up to date on the phone too. An iPad keeps both in any window, even a narrow Split View or Slide Over.

The first time, the panel asks which service hosts your site. Click yours.

![The panel asking for a service, with one button each for Quartz, Obsidian Publish and Digital Garden](../../assets/user-guide/web-choose.svg)

If your vault points at one, it comes first and is marked **Suggested**. That's only a guess, so check it's yours. Callout Studio only reads your vault, and sends nothing anywhere.

Then the steps for that service appear, and the list at the top lights up. That's where you change the service later.

![The panel with Obsidian Publish chosen and its numbered steps](../../assets/user-guide/web-setup.svg)

Close the tab when you are done. It doesn't reopen by itself.

### The steps

The panel numbers the steps in order. Where a step can be done with a button, there is one.

**Nothing is written until you click Create files** (**Create note** for Quartz and Digital Garden).

The panel doesn't tick steps off, because most of them happen on your site. If something is wrong, the step says so.

<details>
<summary>More about the steps and buttons</summary>

A step's words stay the same after you do it; only its button changes, such as **Create note** to **Open note**. If the files need updating, **Update now** appears with a reason.

The buttons:

- **Open garden plugins** and **Open Publication Center** open Digital Garden's windows. For Quartz, **Open Publication Center** opens Quartz Syncer's.
- **Open Publish changes** opens Obsidian Publish's window.
- **Reveal in Finder** (**Show in system explorer** on Windows and Linux) shows files that Obsidian's file list hides.
- **Copy** copies a line of configuration.

If a needed plugin is off, or you are on a tablet, the step explains in words. You can set up more than one service, and the panel remembers the last one you chose.

</details>

### The notice at the top of the settings

When your vault looks published, a notice at the top of the settings says so. A phone doesn't show it.

![The notice saying the vault looks published with Quartz](../../assets/user-guide/web-notice.svg)

**Show me** takes you to the **Publish to the web** row. **✕** dismisses the notice for that service.

It also goes away once you open the panel, and doesn't show when the files already exist.

## The files stay up to date

The files are a copy of your callouts. After you change a callout or the global style, Callout Studio writes them again by itself.

- It only updates files that exist. **To stop updates for a service, delete its files.**
- It never replaces a file you edited. The panel says **Out of date.**, and **Update now** asks first. The Quartz and Digital Garden notes are the exception.
- You still publish the change to your site. Each service below says how.

Every file starts with a short explanation of what it is. In a note it is under **READ THIS**.

<details>
<summary>Updates on several devices, and other details</summary>

Callout Studio checks at startup, after a change, and when changes arrive from another device. It writes only when the files would differ.

Devices with the same callouts write the same files. A device that would write them differently never replaces them by itself. This happens when Callout Studio's settings don't sync to it (Obsidian Sync syncs community plugins only if you turn that on), haven't arrived yet, or when it runs another version.

Its panel then says **Written on another device**. Click **Update now** there only if that device's callouts are the ones you want. From then on, it keeps the files up to date.

While saving is paused, nothing is written. While an icon is downloading, it waits for the icon.

The files are worth writing even with heading and inline callouts turned off: they style your block callouts.

</details>

## Quartz

Quartz needs two things:

- A **note** in your vault, `callout-studio-quartz`, which holds your callouts.
- The **Callout Studio Quartz plugin**, installed in your site once: [Callout-Studio/quartz](https://github.com/Callout-Studio/quartz).

Set it up:

1. In the panel, choose **Quartz** and click **Create note**.
2. Set your **Quartz version**, and install the plugin as below. A site with a `quartz.config.yaml` file is Quartz 5. Otherwise it is Quartz 4.
3. Publish your site as usual.

![The Quartz steps in the panel, after the note was created](../../assets/user-guide/web-setup-quartz.svg)

The order of steps 1 and 2 doesn't matter.

### Where the note goes

The note is created at the top of your vault, or in `content/` if your vault is the whole Quartz repository.

> [!IMPORTANT]
> If your site is built from **only one folder** of your vault, move the note into it. Callout Studio finds it there and keeps it up to date.

<details>
<summary>How the panel helps you find your site's folder</summary>

On a computer, **Reveal in Finder** appears:

- When your vault's folder is named `content`. It shows that folder, inside your site's.
- When your vault is the whole repository. It shows the configuration file, and the panel also checks your version and whether the plugin is loaded.

Otherwise, for example through a linked folder, there is no button. On a tablet there is none either: the plugin is installed where your site is built.

</details>

### Quartz 5

In a terminal, in your site's folder, run:

```bash
npx quartz plugin add github:Callout-Studio/quartz
```

Then **commit and push** `quartz.config.yaml` and `quartz.lock.json`. Your site is built from what you push.

### Quartz 4

In a terminal, in your site's folder, run:

```bash
npm install github:Callout-Studio/quartz
```

Open `quartz.config.ts` and add this after the other `import` lines:

```ts
import { CalloutStudio } from "quartz-plugin-callout-studio"
```

In the same file, add `CalloutStudio(),` to `transformers`, **just before** `Plugin.Description()`:

```ts
      Plugin.CrawlLinks({ markdownLinkResolution: "shortest" }),
      CalloutStudio(),
      Plugin.Description(),
```

The place matters. After `Plugin.Description()`, search and RSS show `[!example]`, and Quartz prints a warning.

**Commit and push** `package.json`, `package-lock.json` and `quartz.config.ts`, all three together. Otherwise the build stops with an error naming `quartz-plugin-callout-studio`.

### If a plugin publishes your notes

Some sites get only the notes you choose to send. Send this note too.

<details>
<summary>Quartz Syncer</summary>

Callout Studio recognizes it. It creates the note in the folder Quartz Syncer publishes, with its publish property on.

The panel adds a step: **Open Publication Center**, select `callout-studio-quartz` and publish it. If the property is off or the folder is wrong, the step says so.

</details>

<details>
<summary>Enveloppe</summary>

Callout Studio recognizes it and creates the note with its share property on.

The panel adds a step: open the note and run **Enveloppe: Upload single current active note**.

</details>

<details>
<summary>Any other plugin</summary>

Publish the note with it, like any other note. The panel reminds you.

</details>

### The Quartz note

The note starts with **READ THIS**, which explains it. In short:

- **Don't edit it.** It is rewritten from your callouts.
- **You can move or rename it,** as long as it stays in a published folder.
- **Keep one only.** Delete any others the build log names.
- **It is not a page on your site.**

<details>
<summary>Its properties, drafts and copies</summary>

The note says `draft: true`. Leave it. The Quartz plugin also keeps the note out of pages, search, RSS and the sitemap.

You can add properties such as tags. Keep the `callout-studio-quartz` property, and don't add it to another note.

If your Quartz 4 site publishes drafts on purpose, add `CalloutStudio(),` to `filters` too. Do the same if a filter of your own stops the build because of this note, and put it before that filter.

If it was edited, the panel says **Changed by hand**; **Update now** replaces it. With several notes, the plugin reads the one named `callout-studio-quartz`.

</details>

### Keep Quartz's callout styles

Callout Studio builds on Quartz's own callout styles, so don't remove them (in Quartz 4, `quartz/styles/callouts.scss`). Without them, some callouts lose color, icon or border.

### After you change a callout

The note is rewritten for you. It reaches your site with your next build. If a plugin publishes your notes, publish the note again.

### Updating the Quartz plugin

The plugin updates separately from Callout Studio.

- **Quartz 5:** run `npx quartz plugin install --latest quartz`, then commit `quartz.lock.json`.
- **Quartz 4:** run `npm install github:Callout-Studio/quartz` again, then commit `package-lock.json`.

### When the callouts don't show

Look in your build log for a line starting with `[Callout Studio]`. The build goes on, with callouts as text.

- **No note was found:** create it, and check that it reaches the folder your site is built from.
- **The note was changed by hand:** click **Update now**, then publish it again if needed.
- **The note is from a newer Callout Studio:** update the Quartz plugin.
- **More than one note:** delete the ones the log names.

**No such line at all?** The plugin was not part of the build. This is the usual reason callouts work at `localhost` but not on the live site: the files from [Quartz 5](#quartz-5) or [Quartz 4](#quartz-4) were not pushed.

<details>
<summary>Build your site the way its host does</summary>

Clone your site's repository into a new, empty folder. Run `npm ci`, then `npx quartz build --serve`, and open the address it prints.

If callouts show as text there but not in your own folder, something wasn't pushed. `git status` in your own folder shows what.

</details>

Tested with Quartz 4.5.2 and 5.1.0, with and without a Quartz Themes theme, and with Quartz Syncer 2.2.0.

## Digital Garden

Digital Garden needs two things:

- A **note** in your vault, `callout-studio-web`, which holds your callouts.
- A small **garden plugin**, also called Callout Studio, installed once from inside Obsidian.

You need a Digital Garden version whose **Publication Center** has **Site → Plugins**. If Digital Garden isn't on yet, the panel shows **Install Digital Garden** first.

![The Digital Garden steps in the panel](../../assets/user-guide/web-setup-garden.svg)

1. In the panel, choose **Digital Garden** and click **Create note**.
2. Click **Open garden plugins**. Search for **Callout Studio** and click **Install**.
3. Click **Open Publication Center**. Under **Notes**, select `callout-studio-web` and publish it.

Your site rebuilds by itself. Then check a note that has a heading callout.

> [!IMPORTANT]
> Install the garden plugin **before** you publish the note. Without it, the note becomes an ordinary page.

If the plugin isn't in the list, paste the GitHub address the panel shows into **Install from GitHub URL**.

### The note

The note starts with **READ THIS**, which explains it. In short:

- **Don't edit it.** It is rewritten from your callouts, even if you changed it, since it holds nothing else.
- **You can move or rename it.**
- **Keep one only.**
- **It is not a page on your site,** and not in its search or feed.

<details>
<summary>Its properties and copies</summary>

Keep `dg-publish: true` and the `callout-studio-web` property, and don't add that property to another note. Other properties, such as tags, are yours.

If it was edited, the panel says **Changed by hand**; **Update now** replaces it.

With several such notes, the plugin reads the one at the top of the vault, or else the first by path, and the panel lists the others. A sync service's copy is kept up to date too.

</details>

### After you change a callout

The note is rewritten for you, but your site changes only after you **publish it again**. Click **Open Publication Center**; the note is listed with other changed notes. If the site looks the same, do a hard refresh.

### If the callouts don't show

Your garden always builds. Look in the build log for a line starting with `[Callout Studio]`:

- **No note was found:** publish `callout-studio-web`.
- **The note was changed by hand:** click **Update now**, then publish again.
- **The note is from a newer Callout Studio:** update the garden plugin in Digital Garden.

## Obsidian Publish

Publish loads two files from your vault: `publish.js` and `publish.css`. Callout Studio adds a marked section to each and leaves the rest alone.

> [!IMPORTANT]
> Publish loads `publish.js` only on a **custom domain**. On a `publish.obsidian.md` address, heading and inline callouts stay as text. Block callouts work on any address.

If the **Publish** core plugin is off, the panel shows **Before you start**. Click **Turn on Obsidian Publish** to open **Settings → Core plugins**, and switch **Publish** on.

1. In the panel, choose **Obsidian Publish** and click **Create files**.
2. Connect a [custom domain](https://obsidian.md/help/publish/domains), if you don't have one. Once is enough.
3. Click **Open Publish changes**, select `publish.js` and `publish.css`, and publish them.
4. Reload your site. If nothing changed, clear the browser cache.

Don't edit the text between `callout-studio:start` and `callout-studio:end`. If you do, you are asked before it is replaced.

### After you change a callout

The files are rewritten for you. Publish them again with **Open Publish changes**.

## Share Note

[Share Note](https://github.com/alangrainger/share-note) shares one note as a web page.

**At the moment, your callouts don't go with it.** Share Note 1.6.2 copies only styles written into the page, and Callout Studio keeps its styles elsewhere. A shared note shows block callouts in Obsidian's own look, and heading and inline callouts as plain text.

This will work in a Share Note version that copies those styles too. Then run **Share Note: Force re-upload of all data for this note** on any note, because styles are uploaded only with your first share.

## Limitations

Open your service to see what to expect.

<details>
<summary>All services</summary>

- **An escaped callout is drawn.** `\[!example]` stays as text in Obsidian, but not on the web. To show the text, use inline code: `` `[!example]` ``.
- **Links to heading callouts** show the heading as typed. Give the link its own text: `[[Note#[!example] Title|Title]]`.
- **Pictures make the files larger.** A few large uploaded icons can double their size.
- **Only these three services** are supported. Elsewhere, heading and inline callouts show as text.

</details>

<details>
<summary>Quartz</summary>

- The note must reach the folder your site is built from. See [If a plugin publishes your notes](#if-a-plugin-publishes-your-notes).
- A Quartz theme may restyle block callouts, such as their title color. Your colors, backgrounds and icons stay.
- Quartz 4 doesn't turn a link to a heading callout into a link at all.
- A block callout name must use only English letters, digits, hyphens and underscores. A name such as `[!הערה]` stays a quotation.

</details>

<details>
<summary>Digital Garden</summary>

- Text in braces at the very end of a paragraph is removed by the garden. Put a character after the brace, such as a period: `[!example]{my text}.`
- A block callout name must use only English letters, digits, hyphens and underscores.
- A block callout's icon appears a moment after the page loads.
- Printing uses the site's icon, not yours. Colors print.

</details>

<details>
<summary>Obsidian Publish</summary>

- Needs a custom domain for heading and inline callouts.
- Readers with JavaScript off, search results and link previews show `[!example]` as text.
- Printing uses the site's icon, not yours. Colors print.

</details>
