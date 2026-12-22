# Translations

The interface is in 32 languages. Only English is inside the plugin. Every other
language is one file, which the plugin downloads when the user needs it.

## Showing a text

Every text that a user sees goes through `t()`:

```ts
import { t } from "../i18n";

t("settings.language");
t("confirm.subtitleName", { name: def.displayName });   // "“{{name}}”"
```

`t()` looks for the key in the language on the screen, then in English. If the key does
not exist at all, it returns the key itself. So a missing translation shows English and
breaks nothing.

Never write an English text directly in the code. `tests/repoSourceRules.test.ts` fails if
you do.

## Adding or changing a text

1. Change `src/i18n/en.ts` only. It is the list of all keys.
2. **A new text:** leave the other languages alone. They show English until someone
   translates it.
3. **A text with a new meaning:** delete the key from the other 31 files. Correct English
   is better than a wrong translation.
4. Run `npm run i18n:generate` and commit what it changed. `npm run build` runs it too.

A few texts must exist in every language, for example those of the import window.
`tests/localeContent.test.ts` tells you when you need to translate one. It also checks that
every translation has the same `{{placeholders}}` as English.

> [!WARNING]
> Some keys are never written in full in the code. `iconPicker.cat.` plus the name of a
> category is one. A search does not find them, so they look unused. All of them are listed
> in `tests/i18nDynamicKeys.test.ts`. Check there before you delete a key.

When a button should end with "…" is explained in
[Windows and dialogs](38-windows-and-dialogs.md).

## How a language reaches the user

`main.js` knows the size and the SHA-256 of every language file of its own version. The
files are downloaded from the plugin's repository, at the tag of that version. So the texts
always fit the version that is installed.

1. **When the plugin loads**, `prepare()` reads the language from the disk. This happens
   before the first text is drawn, so there is no flash of English. It never uses the
   network.
2. **A little later**, `ensure()` downloads the file, but only if it is missing or
   belongs to another version. Nobody asked for this download with a click. The only
   other one like it brings back missing icon drawings at launch.
3. The file is saved as `translations/<id>.json` in the plugin folder.

| What can go wrong | What the user gets |
| --- | --- |
| No network, no file yet | English. The plugin tries again at the next launch. |
| The file on the disk is from another version | The old texts at first. The new file replaces them. |
| The downloaded file does not match its checksum | It is thrown away. |

> [!NOTE]
> Between two releases, a development build cannot download translations. Its texts are
> newer than the ones at the tag, so the checksums differ. To see a language, copy
> `locales/he.json` to `translations/he.json`.

## Which language is shown

`settings.language` holds a code such as `"fr"`, or `"auto"`, which is the default.
`"auto"` follows the language of Obsidian.

A code that has no file of its own falls back to its first part, and then to English:
`de-AT` → `de` → English. Some codes share a file, such as `no` and `nb`. All of this is in
the table `LOCALE_FILES`.

The menu at the bottom of the settings (the globe) has no row for `"auto"`. Choosing the
language that Obsidian uses saves `"auto"`.

## When the language changes

Most of the interface asks for its texts each time it is drawn, so it needs nothing. Some
parts keep their texts, and `applyLocaleChange()` in `main.ts` refreshes each of them:

- the notice about a missing settings file
- the settings page
- the names of the commands, the built-in ones and the user's
- the three sidebar views: Find callouts, Review conversion, Publish to the web
- the callouts in open notes

If you build something that stays open and holds text, add it there.

## Adding a language

1. Create `src/i18n/<id>.ts`, like the other language files.
2. In `src/i18n/index.ts`, add its codes to `LOCALE_FILES` and its name to `localeNames`.
3. Add it to `tests/support/localeTables.ts`. If it is written from right to left, add it
   to `RTL_LOCALES` there too.
4. Run `npm run i18n:generate` and commit the new files.

## Where the code is

| File | What it does |
| --- | --- |
| `src/i18n/en.ts` | All English texts |
| `src/i18n/index.ts` | `t()`, the codes, choosing the language |
| `src/i18n/LocaleStore.ts` | Reading, downloading, checking and saving a language file |
| `src/i18n/localeManifest.ts` | The size and checksum of every file. Made by a script. |
| `locales/` | The files that users download. Made by a script. |
| `scripts/generate-locales.mjs` | That script |
| `src/settings/sections/languagePicker.ts` | The language menu |
