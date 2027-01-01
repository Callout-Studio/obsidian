# Common pitfalls

Mistakes that were really made here, or that are easy to make. Read this page before your
first change. Each point links to the page that explains it.

## Changing data

- **Change callouts and palettes only through [the registry](06-callout-registry.md).** If you
  change an object directly, nothing is repainted and nothing is saved. After a direct change
  to `registry.settings`, call `settingsChanged()`.
- **Repaint first, then save.** Saving reads and writes files, so it can be slow and it can
  fail. The screen should not wait for it.
- **Never call `plugin.saveData()`.** Use `saveSettings()`. It has all the
  [safety checks](20-saving-settings.md).
- **`await saveSettings()` does not mean that it was saved.** Saving can be paused. Before you
  tell the user *Saved*, [check it](20-saving-settings.md#no-error-does-not-mean-saved).
- **A missing `data.json` does not mean a new user.** The file may still be on its way from
  another device. See [When saving is paused](22-paused-saving.md).
- **`cleanupUnusedIconSvgs()` saves nothing by itself.** Save after it.

## IDs

- **Never compare two IDs as they are, and never write your own regex for `[!id]`.** The same
  callout can be written with spaces or dashes, in capital letters, and with a `|`. Use the
  [helpers](05-callout-ids.md#the-helpers).
- **Never put an ID into a selector by hand.** It can contain a quote, and then every rule
  after it is broken. Use the functions in `src/utils/calloutSelector.ts`.

## Drawing notes

- **A change in a callout does not change the note.** So the editor sees no reason to draw
  again. Call `refreshAllCalloutEditors()`. See [Live Preview](25-live-preview.md#when-it-draws-again).
- **A new stylesheet does not redraw Reading view.** Colors change by themselves, but icons
  and names do not. See [Reading view](26-reading-view.md#keeping-open-notes-up-to-date).
- **Ask `shouldRenderToken()` before you draw** a heading or inline callout. If you forget,
  callouts of the theme are drawn too.
- **Use the [shared building blocks](24-render-roles.md#shared-building-blocks)**, and
  `renderIconInto()` for icons. The code that updates icons later looks for exactly these
  elements.
- **Obsidian draws the icon of a block callout only once.** When a callout goes back to the
  theme, the plugin has to put Obsidian's icon back itself.

## CSS

- **No `!important` in `styles.css`.** A test fails. If you need more strength, repeat a
  class. Only the [generated rules](09-css-cascade.md) use it, mostly those for callout
  blocks.
- **Never write a rule for every `.callout`.** It would also change callouts that belong to the
  theme.
- **Leave a value out if it is not yours.** A built-in callout that nobody changed has no
  `--callout-color` from us. That is how a theme can color it.
- **`--callout-color` has two forms.** Most themes want a color, and some want three numbers.
  In the wrong form the color simply disappears, without an error.
- **`.theme-dark` is on `<body>`, and so are the classes of Style Settings.** `.theme-dark
  .some-option .callout` never matches, because no element is inside itself. Write
  `body.theme-dark.some-option .callout`.
- **A class on `<body>` can change at any time.** Do not read it once in code and remember the
  answer. Put the class in the selector, and let the browser decide.
- **Do not make a row of the settings a size container** (`container-type`). Obsidian's own
  `@container` rules have no name, so they match your row and break its layout.

## Settings and windows

- **A button that cannot work now must say why.** Do not use `disabled`. See
  [Settings controls](35-settings-controls.md#buttons).
- **Show ↺ only when there is something to reset.**
- **On a computer, the settings are a window of their own** (since Obsidian 1.14). When the main
  window is hidden behind them, its animation frames stop. Use `requestFrameFor(el, …)` and not
  `window.requestAnimationFrame`. For work that must be done also when nothing is drawn, such as
  writing in the note, use `nextFrameOrSoon()`. To watch the size of an element, make the
  `ResizeObserver` with `followWindow(el, …)`. All three are in `src/utils/`.
- **Do not use `instanceof` on an element or an event.** The settings, and a note that was
  moved to a window of its own, have their own `HTMLElement` and `KeyboardEvent`, so the
  answer is *no*. Ask what you need to know: `"key" in event`, or `el.nodeType`.
- **Obsidian 1.13 does not have every variable of 1.16.** A color from a missing variable is no
  color, and the line or the text is not drawn. Give it a second choice:
  `var(--new-one, var(--old-one))`. The story `obsidianLook` finds the ones without.
- **A long Obsidian menu runs along under the mouse.** `scrollMenuWithWheel()` stops it. See
  `src/ui/menuScroll.ts`.
- **Do not use a `<button>` with the class `dropdown`.** Obsidian's button styles win, and it
  looks wrong. Use `src/ui/dropdownField.ts`.
- **Every text goes through `t()`.** Pass values as `t(key, { name })`. Do not glue texts
  together, because other languages need another order.

## Speed

- **Every element on the screen makes typing slower**, also one in a sidebar that is scrolled
  out of view. A list that can become very long must take the far parts off the page. Find
  callouts does it with `src/ui/sidebarParking.ts`.
- **Do not scan the vault by yourself.** Not at launch, not on a timer and not when a note
  opens. The user presses **Scan for callouts**.

## Obsidian

- **Clean up after yourself.** Use `registerEvent()`, `registerInterval()` and
  `registerDomEvent()`. What stays behind runs twice when the plugin is turned on again.
- **Some parts of Obsidian that we use are not official**, such as `app.setting`,
  `app.customCss`, `app.hotkeyManager`, and the editor in our previews. They can change or
  disappear. Check that they exist, and do something simple when they do not.
- **Do not write down how Obsidian draws something.** A default that repeats Obsidian's own
  number is wrong as soon as Obsidian changes it, as it did in 1.16 with the corners of a
  callout. Leave the value to Obsidian, and [measure it](34-settings-tab.md#showing-what-obsidian-does)
  when you have to show it.
- **It also runs on phones.** Do not use Node or Electron there.
- **A browser says `mouseenter` also when nobody touched the mouse.** It is enough that a
  list moved under it. When the mouse and the arrow keys share one highlight, use
  `src/ui/restingPointer.ts`.

## Phones

- **Do not put the cursor in a field when a window opens.** The keyboard would cover half of
  the screen. `autofocusOnDesktop()` does the right thing.
- **A tap on a preview must not open the keyboard.** `src/settings/previewReadOnly.ts` takes
  care of it.
- **A finger that drags something down can take the whole window along.** Since Obsidian 1.16 a
  window follows the finger. Mark what is dragged with `data-ignore-swipe`, as
  `ui/DragSortList.ts` does. Obsidian does not read `touch-action` from the CSS.
- **A callout in the editor can appear a little late.** Obsidian waits 700 ms after each move
  of the cursor.

## Old versions

- **Never change the ID of a command or of the plugin.** Shortcuts and installs depend on them.
- **A migration must be able to run twice.** Look at the data itself, and not at the version
  number. A backup can come from any version. See
  [Loading and migrations](07-loading-and-migrations.md).
- **Do not rename or remove a saved field without a plan.** Another device of the same user may
  still run an older version. See [Sync](21-sync.md).
