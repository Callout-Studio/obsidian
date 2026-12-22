# How a theme callout looks

The plugin does not draw a theme's callout inside notes. But it shows it in lists,
menus and previews, so it needs its real icon and color. No API gives them, so the
plugin measures.

## Measuring

`ThemeAppearanceProbe` puts real callouts off screen, lets the page style them,
and reads the computed styles. All the theme's callouts are measured together.

It always measures in the main window. The result is kept until the theme, the
snippets or the light/dark mode change. Only the current mode can be measured,
because a theme's dark colors do not exist while the page is light.

### The color

The first of these that has a value:

1. the color of the icon, if the theme draws it in `::before`
2. the color of the title text
3. the color of the title row

### The background

The background color of the callout. If there is none, the first color of its
gradient.

### The icon

Themes draw icons in different ways. The probe tries them in this order:

1. Is the icon hidden?
2. Is there a mask on `.callout-icon`?
3. Is there a visible `<svg>`?
4. Is there a mask on `::before`?
5. Is there a character in `::before`?
6. None of these: the icon is unknown.

`renderThemeIconInto()` draws the answer again in a list. An unknown icon becomes a
dashed circle. That is honest: showing the saved icon would show something the user
never sees in a note.

## Drawing one in a list

```ts
const look = plugin.registry.themeAppearanceOf(def);
```

`look` holds two colors and an icon. When the callout is not the theme's, or was not
measured yet, the colors are `null` and the icon's `kind` is `unknown`.

Most places do not need this. They call `paintCalloutListIcon()`, which draws the right
icon for any callout.

New readings are announced through the registry, so open lists redraw. They never
cause a save.

## Other facts from the theme

Even a callout the theme never names is affected by the theme's general callout
rules. The plugin reads three more things.

### How strong its rules are

The plugin's rules use `!important`, which already wins over ordinary rules. If the
theme uses `!important` too, the more specific selector wins. So the plugin finds the
strongest `!important` callout rule of the theme and the snippets, counts its classes,
and repeats `.callout` one time more than that. In most vaults one is enough. The limit
is 14. See [Winning over themes and snippets](09-css-cascade.md).

### How it writes colors

Obsidian writes `--callout-color` as a full color, such as `rgb(8, 109, 221)`.
Older themes expect only the numbers, `8, 109, 221`. With the wrong form the color
is invalid and the callout has no color. `accentDialect.ts` looks at how the theme
uses the variable and picks the form it expects.

### How it treats all callouts

A theme can change the background or border of every callout. `calloutSurface.ts`
finds these cases, and the plugin adds rules so that the user's colors still show:

- the theme removes the background, or draws it on another element
- it gives titles a color of their own
- it covers the whole box with a decoration
- it adds a border without a color

When the theme does this only in an option, the plugin's rule gets the same
condition. The browser then turns both on and off together.

## Where the code is

All of these are in `src/manager/theme/`.

| File | What it does |
| --- | --- |
| `ThemeAppearanceProbe.ts`, `readCalloutStyle.ts` | Measuring |
| `themeIcon.ts`, `renderThemeIcon.ts` | Reading an icon, and drawing it again |
| `calloutListIcon.ts` | `paintCalloutListIcon()` |
| `studioWeight.ts`, `StudioWeightCache.ts` | How strong our selectors must be |
| `accentDialect.ts`, `accentDialectScan.ts` | How the theme writes colors |
| `calloutSurface.ts`, `calloutSurfaceScan.ts` | What it does to all callouts |
