# Plugin lifecycle

What happens when the plugin starts and stops. All of it is in `src/main.ts`. The
order matters, and this page says why.

## Starting

`onload()` runs these steps:

1. **Show the last known style.** The registry and `CSSInjector` are created, and
   `injectFromCache()` puts the saved stylesheet on the page. Notes look right
   before anything is read from disk.
2. **Prepare saving.** The settings writer, the device store and the reload queue
   are created.
3. **Load the settings.** This is the first step that waits. See
   [Loading and migrations](07-loading-and-migrations.md).
4. **Set the language**, from a file on disk. Nothing is downloaded here.
5. **Start the stylesheet.** `cssInjector.initialize()` writes the real one.
6. **Connect to the notes:** Live Preview and Reading view.
7. **Add the listeners** to the registry.
8. **Add the screens:** the settings tab, the sidebar panels, the commands, the ribbon
   button, autocomplete and the right-click menu.
9. **Start slow work in the background:** saved icons, and a missing translation.

Then, when Obsidian says the layout is ready:

10. **Look at the settings file again.** Obsidian starts reporting changes to the
    file only now, so a file that arrived in the meantime would be missed.
11. **Show one-time messages** and the welcome window, if needed.

## Why this order

- Colors come before settings, because a delay there is visible as a flash.
- Settings come before the screens, so no screen shows default values.
- Icons load last. A missing icon is a small problem, and it appears when it is
  ready.
- If loading the settings fails, the plugin still starts, with
  [saving paused](22-paused-saving.md).

## Stopping

`onunload()` does not wait for anything, because Obsidian does not wait for it.

- The settings writer finishes its write and takes no new ones.
- The stylesheet is removed from every window. If the plugin had switched off the
  theme's callout styles, they come back.
- Every callout on the page gets Obsidian's own icon and title back. Obsidian draws
  an icon once and keeps it, so it would not do that itself.
- Everything registered with `this.register…()` is removed by Obsidian.

## Rules

- **Clean up after yourself.** Use `this.registerEvent()`,
  `this.registerInterval()` and `this.registerDomEvent()`. A plain
  `addEventListener` stays after the plugin is turned off.
- **Do not slow down the start.** Anything that is not visible in the first second
  belongs in the background or after the layout is ready.
- **Check that the plugin is still running** after an `await` in background work.
  The user may have turned it off.
- **Never download at launch without a reason.** See [Privacy](52-privacy.md).
