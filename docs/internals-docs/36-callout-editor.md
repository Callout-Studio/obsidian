# The callout editor

The window for creating and editing a callout. It holds more state than any other
window in the plugin, so read this page before you change it.

## What is in the window

| Part | Notes |
| --- | --- |
| **Display name** | Fixed for a built-in callout |
| **Callout IDs** | The main ID and the other names |
| **Color** | A palette. See [Colors and palettes](16-color-system.md). |
| **Icon** | Opens the [icon picker](37-icon-picker.md) |
| **Live preview** | A real callout in all three roles |
| **Block icon adjustments**, and the same for Heading and Inline | Size and position |

The main ID follows the name. When the user changes "Idea" to "Insight", the main ID
changes from `idea` to `insight`. Built-in callouts are the exception: Obsidian
decides their names and IDs.

There is also code for a **Foldable** setting. It works and has tests, but it is
hidden (`foldSection.hide()`).

## The form is never empty, but a callout can be

This is the reason for most of the tricky code here.

A color field must always show a color. But in a saved callout, a **missing** field
has a meaning:

| Missing field | What it means |
| --- | --- |
| Background | Use Obsidian's own background |
| Text color | Use the theme's text color |
| Icon adjustment | Use the normal position |

So when the window opens, it fills the empty fields with values, only to show them.
If Save then wrote these values, a callout would change just because someone opened
it.

`authoredStyle.ts` solves this. It has one small function per field that answers:
did the user choose this value, or did the form fill it in? Save and the preview
both ask it, so they always agree.

> [!WARNING]
> A new field that the form must fill in needs a function there too, used in both
> `performCalloutEditorSave()` and `draftDefinition()`.

## A new callout

A new callout starts as a copy of the **Default fallback callout**. If the user
creates it from an ID that is already in a note and does not change the style, it is
saved as a callout that keeps following the fallback (`source: "fallback"`).

## The preview

Only the preview shows the draft. The user's notes and the lists change after Save.
[Previews](12-previews.md) explains how.

When the pointer is over a palette in the list, the preview shows it, but the form
does not change. Those colors are kept apart, in `ColorRow.hovered`, so they can
never be saved by mistake.

## Save

The button works when the form is valid and something changed. For a new callout,
being valid is enough. If the user presses it anyway, a notice says what is missing.

1. **Remember the form** as it is at the moment of the click.
2. **Ask about the notes**, if they would change. See below.
3. **Change the registry**, in one `batch()`.
4. **Get the icon's drawing**, if it comes from Material.
5. **Save the file**, and check that it was really written.
6. **Change the notes**, if the user agreed.
7. **Close the window.**

A new name is a new main ID, and the registry cannot rename a row. So Save removes
the old row and adds a new one, and moves the user's commands to the new ID. If the
new row is refused, the old one is put back.

If something fails, the window stays open with everything the user typed. If only the
notes failed, the next Save finishes them first.

## Notes change only after asking

Three edits can reach into the user's notes:

- An ID leaves the callout, but notes still use it.
- The name changes, but titles in notes still show the old one.
- The fold setting changes (hidden for now).

Save counts these first. If no note uses them, nothing is asked. Otherwise the
**Update your notes?** window opens, with two answers:

- **Leave them as they are.** This one is selected at first.
- **Change them to** an ID of this callout. If it has more than one, the user picks
  which.

All the changes together get one notice, with **Undo**.

**While the notes are being changed**, the callout keeps the old IDs too. They are
removed only when the last note is done. If Obsidian closes in the middle, both
spellings still work.

`performCalloutEditorSave()` must get a `noteChoices`. To change no note, pass
`LEAVE_NOTES`. The field is required, so nobody changes notes by forgetting it.

## Taking an ID from another callout

When the user types an ID that another callout has, the window says whose it is. If
the ID can move, it offers **move it here**. No note changes. The notes that use the
ID just get this callout's style.

| The ID is | Can it move? |
| --- | --- |
| An extra ID of another callout | Yes |
| The only ID of a callout that a scan added and nobody styled | Yes, and that row is removed |
| The main ID of another callout | No. Delete that callout first. |
| Obsidian's own ID for a built-in | No |
| Drawn by the theme | No |

## Adding a field to the editor

The whole form is one object, `EditorForm` in `editorForm.ts`. The rows write into it.

1. Add the field to `EditorForm`, and give it a value in `createEditorForm()`.
2. Add it to `draftDefinition()`, so the preview draws it.
3. Add it to `performCalloutEditorSave()`, so it is saved.
4. If a missing value has a meaning, add a function to `authoredStyle.ts`.
5. If it has nothing to do with how the callout looks, clear it in `styleStateOf()`.

**Save** wakes up when the field changes, with nothing to add for it.

To change the window itself, open the file of the row. When something in a row
changes, it writes into the form and calls `host.formChanged()`.

## Where the code is

| File | What it does |
| --- | --- |
| `src/settings/CalloutEditor.ts` | The window: its rows, its preview, Save and closing |
| `src/settings/editor/editorForm.ts` | The form, and everything that is made from it |
| `src/settings/editor/nameAndIdRows.ts` | The **Display name** and **Callout IDs** rows |
| `src/settings/editor/colorRow.ts` | The **Color** row |
| `src/settings/editor/iconRow.ts` | The **Icon** row |
| `src/settings/editor/adjustColumn.ts` | The boxes beside the preview |
| `src/settings/editor/editorIds.ts` | May this callout have these IDs? What does the window say? |
| `src/settings/editor/CalloutEditorValidation.ts` | The rules for a valid form |
| `src/settings/editor/CalloutEditorSave.ts` | Save, steps 3 to 6 |
| `src/settings/editor/EditorSaveSession.ts` | One save at a time, and what to do when it fails |
| `src/settings/editor/authoredStyle.ts` | What the user really chose |
| `src/settings/editor/noteChanges.ts`, `noteChangeQuestion.ts` | What would change in the notes |
| `src/settings/editor/NoteChangesModal.ts` | The **Update your notes?** window |
| `src/settings/editor/calloutVaultSavePlan.ts` | Changing the notes |
| `src/settings/editor/idMoves.ts` | Taking an ID from another callout |
