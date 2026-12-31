# Theme callouts

Some themes style callouts of their own. When the active theme draws a callout,
the plugin leaves it alone. This page explains how the plugin knows which ones
they are.

## The rule

> If the theme draws every name of a callout, the callout belongs to the theme.

A callout can have more than one ID. If the theme draws only some of them, only those
names go to the theme, and the plugin draws the rest. Obsidian's own aliases of a
built-in callout are different: if the theme draws `tip`, then `hint` and `important` go
with it.

There is no setting for a single callout, and nothing is saved in `data.json`. The
answer comes from the theme's CSS each time. When there is no answer yet, the plugin
draws the callout.

Ask with `registry.themeOwns(def)`.

> [!WARNING]
> A callout that belongs to the theme may still have an icon and colors saved in
> the plugin. Nobody sees them. Never draw such a callout from its saved values.
> See [How a theme callout looks](14-theme-appearance.md).

## Finding the callouts a theme names

1. **Read the CSS.** Obsidian keeps the theme's text in `app.customCss`, which is not
   public API. The theme code reads it only through `customCssApi.ts`, and every access
   can fail safely.
2. **Split it into rules.** `cssBlocks.ts` removes comments and flattens nested
   rules.
3. **Look for names.** `themeCalloutScan.ts` finds selectors such as
   `[data-callout="recipe"]`.
4. **Remember the result.** `ThemeCalloutStore` keeps it until the theme or the
   enabled snippets change.

What counts as a name:

- `[data-callout="x"]` and `[data-callout~="x"]` name one callout.
- `*=`, `^=`, `$=` and `|=` match families of names, so they name nothing.
- A name inside `:not()` does not count.
- Only the theme counts. A snippet cannot take a callout from the plugin.

## Naming is not drawing

Many themes name a callout only for an option that is off, or set a value that
changes nothing. If the plugin stepped back every time, the callout would lose its
design for no reason. So there are two more checks:

1. **Is the option on?** Some rules need a class on `<body>`, such as a Style
   Settings option. If the class is missing, the rule does not count.
2. **Does it change anything?** `ThemeClaimCheck` draws the callout off screen
   twice, with the theme's rules for it and without them, and compares. If nothing
   visible changes, the callout stays with the plugin.

The second check runs in idle time and only for callouts that have a design here:
built-in ones and ones the user made. Its answers are kept per theme version and
per light or dark mode. When in doubt, the theme gets the callout.

## Rows for theme callouts

A theme can name a callout the plugin does not know. `syncThemeOverlayRows()`
adds a row for it, with `source: "theme"`. These rows live only in memory. They
are never saved or exported, and they disappear with the theme.

In the settings they are listed under *Callouts from your theme*. The user can preview
them, find them, replace them or turn their uses into plain text, but not edit, copy or
delete them.

## What the plugin still does for them

- Block callouts belong to the theme. The plugin writes no CSS for them, except for
  [a color after the pipe](11-unknown-callouts-and-metadata-colors.md#colors-after-the-pipe).
- Heading and inline callouts are the plugin's own formats, and themes know
  nothing about them. For a theme callout they stay plain text.

## Turning the theme's styles off

The user can switch off **Use your theme's callout styles**. Then the plugin
draws all callouts.

`ThemeCalloutsOff` removes the theme's callout rules from the browser's parsed
copy of the stylesheet, in every window. The theme's files do not change. When
the switch goes back on, or the plugin is turned off, the original text is loaded
again. The user's snippets stay as they are.

Obsidian builds the shape of a callout from values that a theme sets for the whole app, such
as `--radius-m`. So the copy ends with Obsidian's own values, written by hand in
`themeCalloutStrip.ts`: one shape for Obsidian up to 1.15, and one from 1.16 on. When Obsidian
changes them again, [a story fails](46-build-and-test.md#when-obsidian-changes-a-callout).

While the switch is off, every question about the theme gets the answer "this
theme names no callouts".

## When the theme changes

Obsidian sends a `css-change` event. `registerThemeAppearance()` listens to it and
sorts it into three kinds:

| Kind | What happens |
| --- | --- |
| The theme or snippets changed | Read the CSS again and update the rows. |
| Someone else sent the event, but the CSS is the same | Measure again. Many events in a row are grouped. |
| The plugin sent it | Measure again. Do not write the stylesheet. |

Some changes send no event, for example an option that only changes a class on
`<body>`. An observer on the page's classes catches those.

> [!IMPORTANT]
> Writing the stylesheet can send a `css-change`, and a `css-change` can lead to
> writing the stylesheet. This ends only because every step compares first and
> stops when nothing changed. Do not remove those comparisons.

## Where the code is

All of these are in `src/manager/theme/`.

| File | What it does |
| --- | --- |
| `customCssApi.ts` | Reads the theme and the snippets from Obsidian's private CSS API |
| `cssBlocks.ts`, `themeCalloutScan.ts` | Read the CSS and find the names |
| `ThemeCalloutStore.ts` | Keeps the result |
| `ThemeFacts.ts` | Answers "whose callout is this?" |
| `ThemeClaimCheck.ts`, `themeClaim*.ts` | Checks that a name really draws something |
| `themeOverlayRows.ts` | Rows for theme callouts |
| `themeCalloutsOff.ts`, `themeCalloutRules.ts`, `themeCalloutStrip.ts` | The switch |
| `themeAppearanceSync.ts` | Reacts to changes |
