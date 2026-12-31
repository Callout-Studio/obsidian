# Winning over themes and snippets

A theme and the plugin both write rules for the same element. This page explains
which one wins, and why it was built this way.

## Why it must win completely

If a theme wins on one property and the plugin on another, the callout gets the
theme's border with the user's color. To the user this looks broken. So for a
callout the plugin draws, it must win on every property it sets.

## Two tools

**`!important`.** Every rule for a callout's own design uses it. It wins over any
ordinary rule in a theme, however specific that rule is.

**Weight.** When the theme uses `!important` too, the more specific selector wins.
So the plugin repeats `.callout` in its selector:

```css
.callout.callout.callout[data-callout="recipe"] { … }
```

The number of repeats is the **weight**. The plugin finds the strongest
`!important` callout rule in the theme and the snippets, and goes one higher:

```
weight = strongest + 1, at least 1, at most 14
```

Most themes have no such rules, so the weight is 1 and the selectors stay short.

Never write the weight by hand. Selectors for callout blocks go through
`calloutSelAt(id, weight)`.

## How a snippet can still win

A user who really wants to change a callout can. More classes do not help: the plugin
counts the snippets too, and goes one class higher. But it counts only classes. So the
snippet needs `!important` and an `#id` in its selector:

```css
.callout[data-callout="recipe"]:not(#x) {
	--callout-color: rgb(0, 128, 0) !important;
}
```

## Rules that let others win

Three parts do the opposite on purpose:

- **The fallback** for unknown callouts has no `!important`. Any snippet that names the
  callout wins over it.
- **Heading and inline callouts** use plain rules, because no theme styles them. Only
  the icon's size and position, and the fold arrow's color, have `!important`.
- **[Where the text starts](08-css-generation.md#where-the-text-starts)** is the theme's
  decision until the user makes one.

## Who wins

From strongest to weakest:

1. A snippet with `!important` and an `#id` in its selector.
2. Colors from a word after the pipe: `[!note|purple]`.
3. The callout's own design.
4. The global style.
5. A theme's rules for all callouts.
6. The fallback, for callouts nobody defined.

If the theme draws the callout itself, the plugin is not on this list at all.

## Obsidian's own colors

Obsidian reads `--callout-color` in several of its own rules, and it expects a full
color. If the active theme needs the other form (three numbers), those rules of
Obsidian's would break. `coreAccentShim.ts` writes them again with the right color.
It is needed only for such themes.

## Before you change a rule

- Look at the callout in light and dark mode, and inside another callout.
- Test with a theme that uses `!important` on callouts.
- Do not remove `!important` from a callout block because it looks unnecessary.
  Without it, themes win on some properties and not on others.

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/theme/studioWeight.ts` | The weight |
| `src/manager/theme/StudioWeightCache.ts` | Computes it once per pass |
| `src/utils/calloutSelector.ts` | `calloutSelAt()` and the other selector helpers |
| `src/utils/cssSpecificity.ts` | Counts how specific a selector is |
| `src/manager/css/coreAccentShim.ts` | Obsidian's own rules, with the right color |
| `src/manager/css/fallbackCSS.ts` | The fallback |
