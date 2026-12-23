# Replacing and deleting

A callout has two sides: its definition in the settings, and the `[!id]` that people
wrote in their notes. Most actions in this chapter change only one of them. Two can
change both, if the user agrees.

| Action | Changes the definition | Changes notes |
| --- | --- | --- |
| **Delete** | Yes | No |
| **Reset to default** (built-in) | Yes | Only if the user agrees |
| **Replace in vault** | No | Yes |
| **Convert uses to plain text** | No | Yes |
| Editing an ID or a name | Yes | Only if the user agrees |

All of them are in the `⋮` menu of a callout, except the last one, which happens when the
user saves the callout editor.

## Who can be deleted

Only the user's own callouts have *Delete*. A built-in callout always exists in Obsidian,
and a theme's callout comes from the theme. Both would come right back.

## Delete

`handleCalloutDelete` removes the definition and leaves the notes alone. They keep their
`[!id]` and are drawn like the default fallback callout.

1. The notes are counted now, not from an old number. If a note cannot be read, nothing
   is deleted.
2. If the callout is in use, or if it is the default fallback, the user is asked first.
3. The callout and its saved icon are removed, and the file is saved.
4. A notice offers **Undo**. It brings back the callout, its icon and its place as the
   fallback.

## Replace in vault

The user picks another callout. Then `replaceCalloutIdsInVault` goes over the notes and
changes each ID, in blocks, headings and pills.

- The metadata and the fold mark stay: `[!old|red]-` becomes `[!new|red]-`.
- The title changes only if it is the old callout's name, in big or small letters.
  `> [!tip] Tip` becomes `> [!note] Note`, but a title that the user wrote stays.

## Convert uses to plain text

`convertCalloutsToPlainTextInVault` removes the callout and keeps its text:

| Before | After |
| --- | --- |
| `> [!tip] Title` and its lines | `Title`, and the lines without `>` |
| `### [!tip] Title` | `### Title` |
| `[!tip]{text}` | `text` |
| `[!tip]` | `tip` |

Some pills are not changed, because there is no safe way to do it. For example, a pill that holds
another pill, or one whose removal [would change a
formula](33-converting-to-markdown.md#what-is-left-alone).

## Changing many notes

`rewriteVaultFiles` makes all the bulk changes in this chapter. Only *Review conversion*
has its own code (`portableCalloutVault.ts`). You give it a function that gets a note's
text and returns the new text.

- It first checks a copy of each note, and skips notes that would not change.
- The real change goes through `vault.process`. It runs your function again on the text
  that is on the disk now. So an edit made in the meantime is not lost.
- If one note fails, the others still change. The user is told that the change is not
  complete.

> [!IMPORTANT]
> Your function can run twice on the same note. It must not count or remember anything
> between runs.

## Undo

After a change in the notes, the notice has an **Undo** button (`noteRewriteUndo.ts`).

- Only the last change can be undone, and only while the notice is on the screen.
- A note goes back only if nobody touched it since. Other notes are skipped, and the user
  is told how many.
- The old text is kept in memory, up to about 64 MB. If the change is bigger, there is no
  Undo button at all. A partial Undo would be worse.

## Where the code is

| File | What it does |
| --- | --- |
| `src/settings/sections/CalloutRowActions.ts` | Decides which items a menu has |
| `src/settings/sections/calloutVaultActions.ts` | Delete, Replace and Convert |
| `src/settings/sections/builtInResetAction.ts` | Reset to default |
| `src/settings/ReplaceCalloutModal.ts` | The window for picking another callout |
| `src/utils/vaultCalloutScanner.ts` | Counts and changes callouts in notes |
| `src/utils/calloutPlainText.ts` | Turns a callout into text |
| `src/utils/vaultRewrite.ts` | Changes many notes |
| `src/utils/noteRewriteUndo.ts` | Undo |
