# Callout IDs

The ID is what the user types between `[!` and `]`. It looks simple, but one
callout can be written in several ways. Most bugs with IDs come from comparing them
as plain text.

## One callout, several spellings

| Form | Example | Where you meet it |
| --- | --- | --- |
| Typed | `[!My Recipe\|wide]` | In a note |
| Saved | `my recipe` | In the registry and in `data.json` |
| Attribute | `my-recipe` | In `data-callout`, written by Obsidian |

Obsidian changes spaces to dashes when it writes the attribute. So for Obsidian
`my recipe` and `my-recipe` are the same callout. The plugin follows this: two
callouts may not differ only in dashes and spaces.

## The helpers

They are all in `src/utils/calloutId.ts`.

| Function | Use it to |
| --- | --- |
| `splitCalloutMetadata(raw)` | Separate the ID from the part after the pipe |
| `normalizeCalloutId(raw)` | Turn typed text into the saved form |
| `calloutIdentity(raw)` | Compare two IDs |
| `obsidianCalloutAttrId(id)` | Get the attribute form, for a selector |
| `sanitizeCalloutIdInput(raw)` | Clean an ID that the user types in the editor |
| `obsidianDefaultTitle(id)` | Get the title Obsidian shows when there is none |

To check whether two IDs are the same callout:

```ts
calloutIdentity(a) === calloutIdentity(b);
```

`sanitizeCalloutIdInput()` keeps letters, digits, and the marks that belong to letters: in
Hindi, Thai and other scripts the vowels are such marks, and a word without them is another
word.

## The pipe

Obsidian splits the text at the first `|`. `[!note|wide]` is the callout `note`
with the metadata `wide`.

An ID must never contain a pipe. If you pass text from a note to the registry,
normalize it first. Otherwise a new callout called `note|wide` appears.

When you replace an ID in a note, keep the metadata. It belongs to the user. See
[Colors after the pipe](11-unknown-callouts-and-metadata-colors.md).

## Aliases

An alias is another ID for the same callout. `[!tldr]` and `[!abstract]` are one
callout. A callout can have up to 10 IDs in total.

- `get()` and `has()` know only the main ID. `findByAttrId()` and `findByIdentity()`
  also look at aliases.
- The plugin writes CSS for each alias.
- An alias in a note keeps its own title. `[!tldr]` shows *Tldr*, not *Abstract*,
  because Obsidian does the same.
- When the user picks a callout by typing an alias, the alias is what gets written.

## Which form to use

- **Selectors for a callout block:** the attribute form, through `calloutSelAt()`.
- **Selectors for heading and inline callouts:** the saved form, through
  `tokenAttrSel()`. The plugin creates these elements and keeps the spaces.
- **Looking up a callout on the page:** `registry.findByAttrId(value)`.
- **Searching notes:** `registry.vaultIdFormsFor(def)` returns every form that can
  appear.
