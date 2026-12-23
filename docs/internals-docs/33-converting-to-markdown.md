# Converting to standard Markdown

Block callouts work in Obsidian without the plugin. Heading callouts and pills do not:
without the plugin, `## [!tip] Title` shows the raw `[!tip]`.

So a user who wants to stop using the plugin can turn them into normal text. The button is
**Review conversion**, in the *Danger zone* of the settings. It opens a sidebar.

| Before | After |
| --- | --- |
| `## [!tip] Title` | `## Title` |
| `[!tip]{text}` | `text` |
| `[!tip]` | `tip` |
| `> [!tip] Title` | Not changed |
| `> ## [!tip] Title` | `> ## tip Title` |

The last one is a pill, because [heading callouts do not work inside a
quote](24-render-roles.md#one-parser-for-everything).

This changes the whole vault and has no Undo. That is why most of this chapter is about
safety.

## The review

The sidebar shows each change with its text before and after. The user can turn a change
off, or write a different text. No note is touched until the user presses **Convert
selected** and agrees in a second window.

A line can have more than one change, and the user may choose only some of them. So the line is
written again from the chosen ones. Never read such a line alone: a tab before a `-` can be a
nested list or code, and only the whole note can tell. Use the `prefix` of the change.

A custom text must stay on one line and must not change the Markdown around it. For
example, it cannot turn a heading into a list. `assertPortableCustomStructure` checks this.

If a note changes while the sidebar is open, the list is built again. A choice is kept
only if the line is the same and in the same place. Other lines come back turned off,
unless they have a custom text that can still be matched.

## Links to headings

A link points to a heading by its text. When `## [!tip] Title` becomes `## Title`, the link
`[[Note#[!tip] Title]]` breaks. So links are fixed in the same run, in every note.

Sometimes this is not safe. For example, the new title may already exist in the note, and
the link would point to the wrong heading. Then the heading is not converted, and its row
says why.

## Writing the notes

`preparePortableCalloutConversion` reads all the notes and makes a *plan*: the exact old
and new text of each note. `applyPortableCalloutConversion` writes it.

1. All notes are read again. If one of them is different from the plan, nothing is
   written.
2. An open note must have the same text in the editor and on the disk. If not, the user is
   asked to save it.
3. The notes are written one by one. Each is compared again just before it is written.
4. If something goes wrong, the run stops. Notes that were already written stay changed.

After a stop, the rest of the plan is kept in memory, and the button becomes **Finish
conversion**. This is important for the links: a heading may already be converted, while a
link to it is still waiting. If Obsidian is closed first, the rest of the plan is lost.

> [!WARNING]
> A plan can be used once, and only the plan object that was made here is accepted.
> Never build one by hand, and never write a note that is not exactly as in the plan.

## What is left alone

The converter is careful. It does not change:

- code, math, comments and frontmatter. They are found [as *Find callouts* finds
  them](31-finding-callouts.md#one-way-to-read-a-note);
- HTML, and everything inside it. A `<` that starts no real tag, as in `i<n`, is only text;
- a callout inside a link;
- a pill that holds another pill, or a pill without a closing `}`;
- a line that would change its meaning without the pill, and that a `\` cannot fix. For example,
  `$x$[!tip]{5}` would become `$x$5`, which is not a formula any more (`disturbsMath`).

Links and headings are read in the same way, so a link inside a formula is not fixed. There are
two differences, because Obsidian reads links like this:

- A link inside `<b>…</b>` works, so it is fixed. A link in an HTML block, such as `<div>`, does
  not work, so it is not.
- After its `[[`, a link is read as written, also when there is code in it:
  ``[[Note#Use `npm`]]`` is fixed.

## Where the code is

| File | What it does |
| --- | --- |
| `src/portable/PortableConversionView.ts` | The sidebar |
| `src/portable/portableConversionCustom.ts` | Custom text |
| `src/utils/portableCallouts.ts` | Converts the text of one note |
| `src/utils/portableCalloutUnits.ts` | Splits a line into its changes, and writes the chosen ones |
| `src/utils/calloutPlainTextLine.ts` | Converts one line. *Convert uses to plain text* uses it too |
| `src/utils/portableCalloutExclusions.ts` | Finds what must be left alone |
| `src/utils/portableHeadingLinks.ts` | Fixes the links |
| `src/utils/portableCalloutPlan.ts` | Builds the plan |
| `src/utils/portableCalloutVault.ts` | Reads and writes the notes |
