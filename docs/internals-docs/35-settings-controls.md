# Settings controls

The buttons, pickers, fields and rows that the settings pages and the windows share.
Look here before you build a new one: it probably exists.

One idea is behind all of them. **Obsidian draws the control, and we add only what is
missing.** Buttons, fields, toggles, menus and pills are Obsidian's own, so they follow
the user's theme.

## Buttons

**A button that cannot work right now stays pressable.** It looks disabled, and
pressing it shows a notice that says why. A button with the real `disabled` attribute
can explain nothing.

`paintBlocked(button, reason)` sets the look, and `explainIfBlocked(reason)` shows the
notice. Use one method to work out the reason, and call it from both places. Then the
look and the answer cannot disagree.

Real `disabled` is only for a button that is busy (`setButtonBusy()`).

**A red button is `mod-destructive`**, set with `setDestructive()`. Do not use
`setWarning()`, and do not add `setCta()` next to it.

## The reset arrow

↺ is shown only while there is something to reset. There are two ways to hide it:

| Where | How | Why |
| --- | --- | --- |
| Next to a slider or a heading | `paintResetIdle()` | Invisible, but keeps its room, so nothing moves |
| Next to a field | `addFieldResetButton()` | Gone, so the field gets the room |

## Two kinds of picker

| | `SelectDropdown` | `ListboxPopup` |
| --- | --- | --- |
| Use it for | A short, plain choice | A long list where typing helps |
| What opens | An Obsidian menu | A list, usually with a search box |
| Examples | Language, **Fold state** | Callouts, palettes |

Both look like Obsidian's dropdown. Neither one is a real `<select>`, because that
opens the operating system's list, which looks different on every device.

In `SelectDropdown`, `setValue()` and `setOptions()` never call `onChange`. Only the
user does.

### Rules of the searchable list

- Every opening starts with an empty search and the whole list. The field keeps
  showing the current choice.
- **Leaving the field never picks anything.** Only a click or Enter does.
- The *highlighted* row and the *chosen* row are two different things. A highlighted
  palette can be shown in the preview before it is chosen.
- A "Create…" row is last, and is never highlighted at first. Otherwise a quick Enter
  would create something by mistake.
- The search box takes the focus only on a computer. On a phone it would open the
  keyboard.
- **Call `destroy()` when you are done with it.** It listens for clicks on the whole
  document.

`CalloutCombobox` and `PaletteCombobox` are thin wrappers around it.

### Escape

The first Escape should close the open list, and only the second one the window. A
list that opens calls `captureMenuEscape()`. For this to work, the window has to be
registered with `registerMenuScopeHost()`. The settings tab and every window with our
shell already are.

## Fields

**Names.** Give a field its name with `setFieldAccessibleName()`, not `aria-label`.
Obsidian shows every `aria-label` as a tooltip, so the user would see the label twice.

**`TagInput`** is the field with pills: **Callout IDs** and **Your words**.

- Enter, a comma, the + button or leaving the field adds the text. Here leaving the
  field *does* count: a typed ID must not get lost.
- Text that was refused stays in the field, with the reason under it.
- Pasting a list adds all of it.
- A pill has a tooltip only when its text is cut short.
- Escape on a pill goes back to the field, and does not close the window.

**Colors.** `createColorSwatchInput()` is a plain color input. Obsidian's own
`ColorComponent` reports a color only when the picker closes, and we need every change
for the live preview.

## Sliders

The sliders of the style pages are data, in `styleSpecs.ts`: label, range, step, unit,
and how to read and write the value. The default comes from `DEFAULT_SETTINGS`.

The corner rounding of a block callout has no fixed default, because
[Obsidian and the theme decide it](04-data-model.md#chosen-or-left-to-obsidian). Such a
slider has a `choice`, which says whether the user chose a value and how to take it back.
Dragging it away and back in one go chooses nothing.

`wireStyleSlider()` connects one:

- **While dragging** it rebuilds the CSS at most once per frame, and saves nothing.
- **On release** it rebuilds once more, and then saves.

To add a slider, describe it in `styleSpecs.ts`, and then put it in a box with
`sliderRow()` in `declarative/stylePages.ts`.

> [!NOTE]
> The settings are a window of their own since Obsidian 1.14. For anything that needs
> a frame, use `requestFrameFor(el)` and not `window.requestAnimationFrame`. A hidden
> main window gives no frames.

## Callout rows

`drawCalloutRow()` draws a row in the three lists of callouts: icon, name, IDs, colors
and buttons.

- **What the row offers depends on the list it is in**, not on `def.builtIn`. A
  built-in callout that the theme draws is a theme row.
- The IDs that fit are shown whole, and the rest become `+3` with a tooltip.
  `idsLineFit.ts` measures them.
- On a phone or tablet there are no color circles. The icon and the name are drawn in
  the callout's color instead.
- A row does not change when the pointer is over it. Only its buttons do.
- An unchanged icon is not painted again. The user's own pictures always are.

## Notices

Never call `new Notice` yourself. A test checks it. Use:

| Function | For |
| --- | --- |
| `showNotice(kind, text)` | Almost everything |
| `showActionNotice(kind, text, { label, run })` | A notice with a button, such as **Undo** |
| `workNotice(text)` | Work that takes a while |

`kind` says what sort of news it is: `success`, `blocked`, `problem`, `upToDate` and a
few more. It also decides what [the mascot](39-mascot.md) does.

A notice stays for 4 to 10 seconds, depending on how long the text is. One with a
button stays for 10. A click closes it.

## Styling

- **Use Obsidian's variables**, not fixed colors and sizes.
- **For a surface, use our pair:** `var(--cs-surface, var(--background-primary))` for
  the window itself, and `var(--cs-surface-raised, var(--setting-items-background))`
  for something that stands out from it. On a phone in dark mode, plain
  `--background-primary` is pure black, and the window is not.
- **Put hover styles inside `@media (hover: hover)`.** On a touch screen the last tap
  leaves its hover style behind.
- **`tests/repoStyles.test.ts` compares the classes and variables** in `styles.css`
  with the ones in the code. It fails if you leave one unused.

## Where the code is

| File | What it does |
| --- | --- |
| `ui/blockedButton.ts`, `ui/busyButton.ts` | Buttons that explain, or wait |
| `ui/destructiveButton.ts` | Red buttons |
| `ui/resetArrow.ts` | ↺ |
| `ui/selectDropdown.ts` | The plain picker |
| `ui/listboxPopup.ts` and the files next to it | The searchable list |
| `ui/restingPointer.ts` | A mouse that nobody moved does not choose a row |
| `ui/menuEscape.ts` | Escape closes the list first |
| `ui/TagInput.ts` | The field with pills |
| `ui/DragSortList.ts` | Dragging rows in the list of icon libraries |
| `settings/styleSpecs.ts`, `settings/styleControls.ts` | Sliders |
| `settings/sections/CalloutRowRenderer.ts` | A callout's row |
| `ui/mascot/mascotNotices.ts`, `ui/noticeAction.ts` | Notices |
