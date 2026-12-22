# Colors and palettes

How a callout stores its colors, what a palette is, and why callout backgrounds are
see-through.

## What a callout stores

Every color is stored twice, for light mode and for dark mode, as `#rrggbb`.

| Color | Fields | Where you see it |
| --- | --- | --- |
| Accent | `colorLight`, `colorDark` | Title, icon and border |
| Background | `bgColorLight`, `bgColorDark` | Behind the callout |
| Text | `textColorLight`, `textColorDark` | The text inside |

Two more fields change the background. `bgGradient` adds a second color and a
direction. `transparentBg` means there is no background at all.

## A palette is copied, not linked

A **palette** is a set of these colors with a name. When the user picks one,
`bakePaletteColors()` copies its colors onto the callout. The callout also remembers
the palette in `paletteId`.

The stylesheet never looks at a palette. It reads only the colors on the callout.
So the link matters only when a palette changes:

| What happens to the palette | What happens to its callouts |
| --- | --- |
| Its colors change | They all get the new colors, in one step |
| It is deleted | They keep their colors. The editor shows *Deleted color* and can bring it back. |
| It gets a new name | They look the same. But the name is also a word people type in notes, so the plugin asks whether to change the notes too. |

> [!WARNING]
> `bakePaletteColors()` sets **every** color field, also the ones the palette does
> not have. If you add a field and skip that, an old gradient stays on the callout
> after the user picks a plain palette.

## Two kinds of palettes

**Presets** come with the plugin, in `utils/colorPalettes.ts`. Some are Obsidian's
own colors, and the rest are extra colors.

**Saved palettes** belong to the user, in `settings.customPalettes`. Their IDs start
with `cp-`.

### Rules for presets

Callouts in people's vaults already use these IDs and colors. So:

- **Never change a preset's colors.** Add a new preset, and move the old one to
  `getRetiredPalettes()`. It disappears from the menu, but callouts that use it
  still show its name.
- **Never just change an ID.** Put the old ID in `legacyIds`.
- **A new preset must look different** from all the others. A test measures it.

### Rules for saved palettes

- **No two with the same name.** The name is also a
  [color word in notes](11-unknown-callouts-and-metadata-colors.md#colors-after-the-pipe),
  so two names that give the same word are not allowed either.
- **No two with the same colors.** The editor does not save a copy. If a file brings
  one, `consolidatePalettesByColor()` keeps the oldest and moves the callouts to it.
- **An imported palette replaces** the one with the same name.

## A palette from one color

Most users pick one color, and `derivePaletteFromColor()` makes the other five:

1. **Background:** a pale version of the color. A slider sets how strong it is, from
   10% to 30%.
2. **Accent:** the picked color, made darker or lighter until it is easy to read on
   that background (a contrast of at least 3:1).
3. **Text:** almost black, or almost white.

The accent can end up different from what the user picked. Pure yellow becomes a dark
yellow in light mode. There is no way to calculate the original back, so the palette
keeps it in `baseColor`. The editor always starts from `baseColor`.

The user can also set each color alone. Then nothing is corrected, and the editor only
warns when the text is hard to read.

## Why backgrounds are see-through

Obsidian makes a callout background from a see-through color. That is why a callout
inside another callout looks a little darker: the two layers add up. A solid
background would break this. The inner callout would have the same color as the outer
one, and its edges would disappear.

So the plugin avoids writing the picked color as it is. It looks for a see-through color
that gives the **same result** on Obsidian's page color:

```
see-through color × alpha + page color × (1 − alpha) = the color the user picked
```

- `tintColorAt()` in `utils/colorUtils.ts` finds the color for a given alpha.
- `resolveBgAlpha()` in `utils/bgTintAlpha.ts` picks the alpha. It must be strong
  enough to reach the color, and strong enough that a deep pile of callouts never
  becomes stronger than the accent.
- If the picked color is too strong for that, it is written as a solid color.
- Both ends of a gradient use the same alpha. Otherwise one side would look heavier.
- In dark mode Obsidian blends a callout with the page and keeps the lighter of the two.
  A background darker than the page would disappear, so it gets `mix-blend-mode: normal`.

**No background is not a very pale background.** A pale color would still cover the
callout behind it. `transparentBg` writes `transparent`, so the outer callout shows.

## The palette editor

`PaletteEditorModal` is one window for making and editing a palette. Things to know
before you change it:

- The preview is a real callout with an ID of its own, `palette-demo`. See
  [Previews](12-previews.md).
- The sun and moon button switches **all of Obsidian** to the other mode while the
  window is open. The window puts the mode back when it closes.
- It can open on top of the callout editor. So it keeps the preview that was there
  before, and puts it back too.
- The window only returns the palette. Saving it, and asking about the notes, is in
  `settings/sections/paletteFlows.ts`.

## Adding a field to palettes

Change all of these. Without the second one, the field disappears the next time the
plugin loads, and no error is shown.

1. `CustomPalette` in `types.ts`, and `ColorPalette` in `utils/colorPalettes.ts`
2. `sanitizeCustomPalettes()` in `utils/paletteSanitize.ts`
3. `bakePaletteColors()`, if callouts need it too
4. `palettesVisuallyEqual()`, if it changes how the palette looks
5. `buildResult()` in the palette editor

## Where the code is

| File | What it does |
| --- | --- |
| `src/utils/colorPalettes.ts` | The presets, copying, comparing |
| `src/utils/colorUtils.ts`, `bgTintAlpha.ts` | Color math |
| `src/utils/colorNames.ts` | Suggests a name for a color |
| `src/utils/paletteSanitize.ts`, `mergePalettes.ts` | Loading and importing |
| `src/settings/PaletteEditorModal.ts`, `palette*.ts` | The editor and its parts |
| `src/settings/declarative/palettesPage.ts` | The list in the settings |
