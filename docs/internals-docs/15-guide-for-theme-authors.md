# Guide for theme authors

This page is for people who write an Obsidian theme. It explains how Callout
Studio treats the callouts in your theme.

**Your callouts stay yours.** If your theme draws a callout, Callout Studio writes
no CSS for it. It only shows it in its menus and lists, with your icon and your
color.

## Naming a callout

Use the ID in lower case, with `=`:

```css
.callout[data-callout="recipe"] {
	--callout-color: 230, 120, 40;
	--callout-icon: lucide-chef-hat;
}
```

- `recipe` now appears in Callout Studio under **Callouts from your theme**. Users can
  insert it, find it in their notes and replace it with a callout of their own.
- Selectors such as `[data-callout*="recipe"]` still work in notes, but Callout
  Studio cannot list them, because they do not say which names exist.
- Capital letters do not work. Obsidian writes the attribute in lower case.
- An ID with spaces, such as `my recipe`, becomes `my-recipe` in the attribute.

The rule must change something people can see. If it does not, the callout stays
with Callout Studio.

## Colors

Obsidian 1.13 and later writes `--callout-color` as a full color. Older versions
wrote three numbers. Both work. Pick one and use it everywhere in your theme.

| You write | You read |
| --- | --- |
| `--callout-color: rgb(230, 120, 40)` | `color: var(--callout-color)` |
| `--callout-color: 230, 120, 40` | `color: rgb(var(--callout-color))` |

If your theme mixes them, some callouts lose their color.

## Icons

Set `--callout-icon`. Callout Studio also recognizes a mask on `.callout-icon` or its
`::before`, and a character in the `content` of `::before`.

If your icon is drawn in another way, it still works in notes. In Callout Studio's menus
it shows as a dashed circle.

## Options

Put optional styles behind a class on `body`, as Style Settings does:

```css
body.fancy-callouts .callout[data-callout="recipe"] { … }
```

While the class is missing, the rule does not count, and a user who has their own
`recipe` callout keeps it. Callout Studio reads your `/* @settings */` block to
find these classes.

## Rules for all callouts

Rules such as `.callout { border-radius: 0 }` work on Callout Studio's callouts
too. They only lose where the user chose something else.

Use `!important` only when you need it. Callout Studio has to use a stronger
selector to win against it, and then users find it harder to change things in a
snippet.

## Words after the pipe

In `> [!note|wide]`, `wide` is a word your theme can style:

```css
.callout[data-callout-metadata~="wide"] { … }
```

Callout Studio finds these words and suggests them while the user types. `~=`
means a whole word and is the best choice. With `*=`, the word `wide` also matches
`widescreen`.

If a word works only on some callouts, add their ID to the same selector:

```css
.callout[data-callout="recipe"][data-callout-metadata~="spicy"] { … }
```

## If the user turns your styles off

Users can switch off **Use your theme's callout styles**. Callout Studio then
removes your callout rules while it runs and draws all callouts itself. Your files
do not change, and everything returns when the switch goes back on.

## Testing

Install your theme in a test vault. Then, in the plugin's repository, run:

```bash
npm run themes:report -- "/path/to/your/vault"
```

It reads the themes installed there and writes a note into the vault. The note
lists what Callout Studio finds in each theme, and what to check by hand.
