# Previews

While the user edits a callout, the settings show it live. The preview is a real
Obsidian callout, so it looks the same as in a note. This page explains how a draft
gets its style without touching the user's notes.

## The preview slot

The registry has one place for a callout that is not saved:

```ts
registry.setPreviewDefinition(draft, true);
// … and when the preview closes:
registry.setPreviewDefinition(null);
```

- A preview is never saved or exported. The `true` keeps it out of the lists in
  the settings.
- It uses an ID of its own, not the ID of the real callout. So the callouts in the
  user's notes do not change while the user is still choosing.

| ID | Used by |
| --- | --- |
| `new-callout-preview` | The callout editor |
| `global-style-demo` | The style pages |
| `palette-demo` | The palette editor |
| `demo` | The welcome window |

There is only one slot. The palette editor can open on top of the callout editor,
so it remembers the preview that was there and puts it back when it closes.

While a preview is open, a change that arrives from another device waits. See
[Sync](21-sync.md).

## Fast updates

Dragging a color slider changes the preview many times a second. Building the whole
stylesheet each time would be slow, and the browser would style every open note
again.

So each window has a second, small stylesheet only for the preview:

```ts
plugin.cssInjector.repaintPreview(previewEl);
```

It writes only the small sheet. `previewEl` is optional. Pass it if the icon can
change too. When the callout editor closes, it calls `releasePreview()`.

The first two IDs in the table are reserved: nobody can create a callout with them.
Their rules are never in the main stylesheet, so opening and closing such a preview
does not change the main sheet at all.

## The box

`LiveCalloutPreview` draws the sample in Obsidian's own editor, in Live Preview. So all
three roles look exactly as they do in a note, and a click on a callout shows its raw text.

- **It is read-only.** Every attempt to write is dropped, and a notice says so.
- **On a phone, a tap does not open the keyboard.**
- **The cursor rests at the end of the sample**, outside the callout. If it rested inside,
  Obsidian would measure the line wrong, and the next click would show squeezed text.

Obsidian has no public API for this editor. `EmbeddableMarkdownEditor` gets it from
`app.embedRegistry`. If that stops working, the preview is drawn with `MarkdownRenderer`,
as in Reading view.

## Showing the user's own CSS

A user may have a snippet for `[!recipe]`. The preview has another ID, so the
snippet would not match it, and the preview would be wrong.

`borrowedCalloutRules.ts` solves this. It finds the rules on the page that name the
draft's ID and copies them for the preview's ID.

## Where the code is

| File | What it does |
| --- | --- |
| `src/settings/LiveCalloutPreview.ts` | Draws the preview |
| `src/settings/EmbeddableMarkdownEditor.ts`, `embeddedEditorOwner.ts` | Obsidian's editor inside the box |
| `src/settings/previewReadOnly.ts` | Keeps it read-only, without a keyboard |
| `src/settings/previewOwnership.ts` | Opens and closes the simple previews |
| `src/manager/css/previewRepaint.ts` | Decides which sheet to write |
| `src/manager/css/PreviewLayer.ts` | The small stylesheet |
| `src/manager/css/borrowedCalloutRules.ts` | Copies the user's rules |
