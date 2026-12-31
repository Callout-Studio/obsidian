# Extending the plugin

Most new things need a change in several places. If you miss one, everything seems to work,
and then a value is lost at the next launch or missing from a backup. This page tells you
where each checklist is, and has the ones that belong to no other page.

## Where to look

| You want to add | Read |
| --- | --- |
| A setting | [The data model](04-data-model.md#adding-a-setting), then [The settings tab](34-settings-tab.md#adding-a-setting) |
| A field of a callout | [Below](#a-field-of-a-callout) |
| A field of a palette | [Colors and palettes](16-color-system.md#adding-a-field-to-palettes) |
| A slider or switch in **Global styling** | [Below](#a-style-option) |
| Anything that changes how a callout looks | [CSS generation](08-css-generation.md), and the checklist in `.agents/skills/callout-look-change/SKILL.md` |
| A command | [Commands and menus](29-commands-and-menus.md#adding-a-built-in-command) |
| An item in the right-click menu | [Below](#an-item-in-the-right-click-menu) |
| A text or a language | [Translations](45-translations.md) |
| An icon library | [Below](#an-icon-library) |
| Import from another plugin | [Importing from other plugins](41-importing-from-other-plugins.md) |
| An export format | A row in `ExportFormatModal.ts`. See [Import and export](40-import-export.md). |
| A website service | [Callouts on a website](44-web-targets.md#adding-a-service) |
| An animation of the mascot | [The mascot](39-mascot.md#adding-an-animation) |
| A member of the API | [The public API](48-public-api.md#adding-a-member) |

## A field of a callout

1. Add it to `CalloutDefinition` in `src/types.ts`. If it is a switch, make it `true` or
   missing, and never `false`.
2. Add it to `COMPARED_FIELDS` in `src/manager/calloutCompare.ts`. This list decides if a
   built-in callout was changed, and only changed ones are saved.
3. Make it [survive an export and an import](40-import-export.md#when-you-add-a-field-to-a-callout).
4. Use it where callouts are drawn. For a look, that is usually `CSSInjector.ts`.
5. Add it to [the callout editor](36-callout-editor.md#adding-a-field-to-the-editor).
6. If callouts that are already saved need a value, write a
   [migration](07-loading-and-migrations.md).

TypeScript reminds you of step 2, and of a part of step 3. It does not remind you of the rest.

**Removing a field?** Add its name to `RETIRED_FIELDS` in `src/utils/importFields.ts`. Then an
old backup does not get a warning about an unknown field.

## A style option

These are the sizes, borders and corners that all callouts share.

1. Add it to `GlobalStyleSettings` in `src/types.ts`, and its default to `DEFAULT_SETTINGS`.
   If Obsidian or the theme sets it too, "not chosen" has to be
   [a value of its own](04-data-model.md#chosen-or-left-to-obsidian).
2. Read it in `src/utils/globalStyleMerge.ts`. Without this it is lost at every launch.
3. If it is a number, limit it in `clampGlobalStyle()` in `src/utils/settingsGuards.ts`. A file
   that was edited by hand can hold anything.
4. A slider is one entry in `src/settings/styleSpecs.ts`. Put it on its page in
   `src/settings/declarative/stylePages.ts`.
5. Write the CSS for it. See [CSS generation](08-css-generation.md).

## An item in the right-click menu

1. Add its ID to `ContextMenuItemId` in `src/types.ts`.
2. Add it to `DEFAULT_CONTEXT_MENU_ITEMS` in `src/constants.ts`, for each kind of callout that
   should have it.
3. Write what it does in `src/editor/contextmenu/items.ts`, and add it to `BUILDERS`. If
   it changes the note, add it to `EDITS_NOTE` too. Reading view then leaves it out.
4. Give it a name and an icon in `src/settings/menuItems.ts`, and the text in `en.ts`.

Users who already have a menu get the new item at its end.

## An icon library

1. **Read its license first.** Write what it asks for in `docs/THIRD-PARTY-NOTICES.md`.
2. Add it to `IconSourceId` and `IconPackId` in `src/types.ts`.
3. Write `src/icons/packs/<name>.ts`, like the ones that are there.
4. Add it to both tables in `src/icons/registry.ts`.
5. If it is downloaded, add it to `scripts/generate-icon-packs.mjs`, and publish its file as
   described below.
6. Run `npm test`. A few tests list all the libraries and will fail. They show you what is left.
7. Write its size in [Privacy](52-privacy.md), and add it to the user guide.

Every library makes `main.js` larger, because its list of names is inside. Check the size
against the limit in `.github/workflows/release.yml`.

## Refreshing icon pack artwork

Icon libraries are files in `packs/`. Users download them through jsDelivr, or from
GitHub if that fails, at a tag of their own (`PACKS_TAG`, now `packs-v3`).

1. Update the npm package of the library.
2. Run `npm run icons:generate -- --pack=<id>`. It writes the file in `packs/` and the list of
   names, and prints a size and a checksum.
3. Put them in `src/icons/data/packManifest.ts`.
4. Choose a **new** tag, and write it in `PACKS_TAG`. `tests/iconPackData.test.ts` names it too.
5. Commit, and push the tag.
6. Only then release a version of the plugin that uses it.

> [!CAUTION]
> Never change an old tag. The download server keeps the files of a tag forever, so some users
> would get the old file, and its checksum would be wrong. One tag serves all the libraries. If
> it is missing, every **Download** button fails.

**Simple Icons** is special, because each logo can have its own license. If a new version
brings a license that the script does not know, the script stops. Read the license, and add it
to `SI_SHIPPED_LICENSES` or `SI_WITHHELD_LICENSES`. The script also writes
`docs/SIMPLE-ICONS-LICENSES.md`. Commit it with the rest.

## Before you finish

- Did you try it after restarting Obsidian? That is when a missing step shows.
- Does it survive an export and an import?
- Is there a text in the code that should be in `en.ts`?
- Does it work in Live Preview, in Reading view and on a phone?
- Do the [user guide](../user-guide/README.md) and these pages still tell the truth?
