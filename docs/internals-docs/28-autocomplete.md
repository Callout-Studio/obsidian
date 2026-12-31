# Autocomplete

Two lists help the user write a callout. Both are Obsidian `EditorSuggest` classes.

| The user types | The list shows | Class |
| --- | --- | --- |
| `[!` | Callouts | `CalloutAutoComplete` |
| `\|` after an ID | Colors, layout words and other words | `CalloutMetadataSuggest` |

The settings for both are on the page **Autocomplete and metadata**.

## The callout list

### When it opens

`calloutTriggerContext.ts` looks at the text before `[!` and decides the role:

| Text before `[!` | Role |
| --- | --- |
| `>`, `> >` … | Block |
| `#` to `######` and a space | Heading |
| Anything else, or nothing | Inline |

It does not open in code, after `\`, or after `[[`.

If the user turned off **Callout autocomplete**, the list opens only when one of our
commands wrote the `[!`. A command that writes `> [!` and then shows nothing would be
useless.

### What it shows

Callouts whose ID, name or alias contains the typed text, sorted by name. The list is
not ranked. Only Quick insert puts the best match first.

- In a heading or a pill, callouts of the theme are left out, because themes only style
  blocks. If the user turned off **Include your theme's callouts**, they are left out
  everywhere.
- The last row creates a new callout with the text the user typed.

### What it writes

| Key | Result |
| --- | --- |
| Enter or click | The whole header: `[!tip] Tip`. Then the cursor moves to the place where the user writes next. |
| Tab | Only the ID. The cursor stays before the `]`, so the user can add `\|red`. |
| `\|` | Finishes the ID and opens the second list |

The list is drawn a moment after each key. Somebody who types fast reaches `|` while it still
shows the matches of a shorter word. Then `|` is only a character (`suggestKeys.ts`).

The list writes the spelling that matched. If the user typed `tl` and it matched the
alias `tldr`, the note gets `[!tldr]`. A title that the user wrote stays. In a block, a
title that is only the name of a callout is replaced.

> [!WARNING]
> **Tab** and `|` never write or delete the `]`. Obsidian adds it by itself when the
> user types `[`, so writing it again would leave `]]` in the note. Enter writes the
> whole header again, so it must replace the old `]` too.

After the user creates a new callout, the editor window was open for a while and the
note may have changed. So the list reads the line again. If the `[!` is not there
anymore, nothing is written and a notice says so.

## The metadata list

This list opens after the `|` in `[!tip|`. It has five kinds of groups, and each snippet
gets a group of its own:

1. **Colors**, like `red` and the user's saved palettes.
2. **Layout**: `hide-title`, `hide-icon` and `end-icon`, each only
   [where it changes something](11-unknown-callouts-and-metadata-colors.md#layout-words).
3. **The user's own words** from the settings.
4. **Theme words**, which the active theme reacts to.
5. **Snippet words**, from the user's CSS snippets.

It does not know what the last three mean. It reads them from the CSS: if a rule selects
`[data-callout-metadata~="wide"]`, then `wide` is a word. See
[Theme appearance](14-theme-appearance.md).

- A callout has one color, so picking a color replaces the color that is there.
- Some words only work alone, or only as the first or the last one. The list hides a
  word that must be alone or first where it cannot work. For a last word it only shows a
  hint.
- **Tab** picks and closes the list, but the cursor stays before the `]`. When the user
  types a space, the list opens again for the next word. **Enter** picks and finishes.

`metadataSuggestions.ts` builds the rows and has no Obsidian code in it, so it is easy
to test.

## Opening a list from code

```ts
autoComplete.triggerNow(editor, file, true);
```

Obsidian has no public way to open an `EditorSuggest`. This uses an internal function
(`workspace.editorSuggest.trigger`). If Obsidian removes it one day, the list will not
open by itself, and typing still works.

## Where the code is

All in `src/editor/`:

| File | What it does |
| --- | --- |
| `AutoComplete.ts` | The callout list |
| `calloutTriggerContext.ts` | Decides if and how it opens |
| `autoCompleteCursor.ts` | Where the cursor goes after a pick |
| `CalloutMetadataSuggest.ts` | The metadata list |
| `metadataSuggestions.ts` | Builds the metadata rows |
| `suggestKeys.ts` | Tab and `\|` |
