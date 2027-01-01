# Build and test

How to run the plugin from its source, and what checks your change. How to send a change is
in [Contributing](../CONTRIBUTING.md).

## Setting up

```bash
npm install
npm run dev
```

`npm run dev` builds `main.js` again on every save. It keeps running until you stop it.

The easiest way is to put the repository inside the plugins folder of a test vault:
`<vault>/.obsidian/plugins/callout-studio/`. The repository is then the installed plugin,
and there is nothing to copy. Reload Obsidian to see a change.

If the repository is somewhere else, copy `main.js`, `manifest.json` and `styles.css` to
that folder after each build.

> [!TIP]
> If your change does not show up, look at the time of `main.js`. Then check that the vault
> does not have a second folder with the same plugin.

## The commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds on every save. `main.js` is large, because it has source maps. |
| `npm run build` | Checks the types, then builds the small `main.js` that users get |
| `npm test` | Runs the tests in `tests/`, without Obsidian |
| `npm run test:obsidian` | Builds, and runs the [stories](#stories-in-the-real-obsidian) in the real Obsidian |
| `npm run lint` | Runs ESLint |
| `npm run format` | Formats `src/` and `tests/` |
| `npm run i18n:generate` | Makes the [language files](45-translations.md) |
| `npm run icons:generate` | Makes the [icon files](49-extending.md#refreshing-icon-pack-artwork). Only by hand. |
| `npm run garden:build`, `npm run quartz:build` | Build the two [site plugins](44-web-targets.md) |
| `npm run welcome` | Opens the welcome window in Obsidian (macOS) |
| `npm run themes:report` | Writes a checklist about your installed themes into the vault |

## The build

`scripts/esbuild.config.mjs` puts `src/main.ts` and everything it imports into one file,
`main.js`. Obsidian and CodeMirror are not included, because Obsidian provides them when the
plugin runs.

- **The code does not know if it is a development or a production build.** All `console`
  lines stay in. See [Logging](51-logging.md).
- **`styles.css` is released without its comments.** They are most of the file. The
  production build writes that copy to `dist/styles.css`, and `release.yml` uploads it. For
  your own vault, the one in the repository works the same.
- **The website renderer** is built first, and placed in `main.js` as text. The *Publish to
  the web* panel writes it into the user's files.
- **Do not raise `@codemirror/view` or `@codemirror/state` by hand.** They must fit the
  versions that the `obsidian` package asks for.

## The tests

`npm test` builds every `tests/*.test.ts` and runs them in Node. It needs no browser and no
Obsidian. These files stand in for them:

| File in `tests/support/` | What it gives you |
| --- | --- |
| `obsidianStub.ts` | The `obsidian` module |
| `asObsidian.ts` | A chosen version of Obsidian, where two versions draw differently |
| `fakeDom.ts` | A small DOM |
| `cssInjectorHarness.ts` | A registry with its stylesheet |
| `discoveryHarness.ts` | A plugin with a vault of notes |
| `syncReplicaHarness.ts` | Two devices that share one `data.json` |

**What belongs here** is what the plugin works out by itself: what a file is read as, which
CSS comes out, what wins when two devices changed the same thing. Also what a story cannot do
on purpose: a write that fails in the middle, two things that finish in the wrong order.

**What does not belong here** is how Obsidian behaves. A stand-in does what its author thinks
that Obsidian does. When Obsidian changes, such a test still passes, and the user finds the
bug. Write a [story](#stories-in-the-real-obsidian) for that.

When you write a test:

- **It is part of the build.** A type error in a test fails `npm run build`.
- **No `await` at the top of the file.** The build does not allow it.
- **Wait for a result, not for a number of turns.** `until()` in `tests/webPanel.test.ts`
  waits until something is true, with a limit in time. Counting turns fails on a slow
  computer.
- **A known bug is a `todo` test.** It does not fail the run.

## Stories in the real Obsidian

`e2e/` has tests that use the plugin as a person does, in the real Obsidian. A story is a
chain of steps: add a callout, see it in a note, change it, restart Obsidian, delete it, undo.

```bash
npm run test:obsidian
```

They run in [Docker](https://www.docker.com/), in the same Ubuntu as on GitHub, so start Docker
first. Nothing opens on your screen, and you can go on working: the run has its own copy of the
plugin. The Obsidian that is installed on your computer, and your vaults, are never touched. Every
story gets a profile and a vault of its own.

On a Mac with Apple silicon this is the Obsidian for ARM, and GitHub has the one for x64. The
stories should end the same in both, but only GitHub's run proves it for x64.

The first run downloads about 3 GB: Ubuntu, and Obsidian. To get the space back, delete the image
and the volume, both called `callout-studio-stories`. `docker builder prune` clears the rest, also
for your other projects.

Each story runs four times: in the oldest Obsidian that the plugin supports (`minAppVersion`)
and in the newest, each as a computer and as a phone. To choose another version, write it as
`app/installer`: `OBSIDIAN_VERSIONS="1.15.1/latest" npm run test:obsidian`. For one device, add
`OBSIDIAN_DEVICES="phone"`. Each of the four has a screen of its own, so they run at the same
time. Every line of the log starts with the one it is from.

A story that fails starts over once, in a new Obsidian: now and then Obsidian or its WebDriver
dies in the middle of one. A fault of the plugin fails the second time too. The log says
`RETRYING` beside such a story, and every failure keeps its own picture. If the same step
is there again and again, look for the reason.

One run of all the stories takes many minutes. While you work on one, write its name:
`npm run test:obsidian -- --spec stories/icons.e2e.ts`.

To see a story happen, or to check your own system, run them on your own screen. Leave the
computer alone while it runs: a window that takes the keyboard focus closes the menu a story has
just opened.

```bash
npm ci --prefix e2e       # once
npm run test:obsidian:here
```

On a Mac, choose an English keyboard layout first. The WebDriver types through the layout that is
on, and with a Hebrew one the `|` and `,` of some stories do not arrive.

Here Obsidian is kept in `.cache/callout-studio-obsidian/` in your home folder.

| Folder in `e2e/` | What it has |
| --- | --- |
| `stories/` | One file for each story |
| `support/` | What the stories press and read: the settings, the callout editor, a note, `data.json` |
| `vault/` | The vault they start with |
| `docker/` | The Linux they run in, and its screen |

When you write a story:

- **Do what a user does.** Press the button that is tested, and type with real keys. Only
  steps that prepare something may use the plugin's code.
- **Check that something changed:** on the screen, in the note's text, in `data.json`, or in the
  colour that is really drawn.
- **Wait for a result, never for a time.** `eventually()` reads until the answer is right.
  `press()` waits until a button stops moving.
- **Take the words from `src/i18n/en.ts`** with `text()`.
- **An error in the console fails the step.**
- **See it fail.** Break the feature on purpose once, and check that the story notices.
- When a story covers what a test in `tests/` checked with a stand-in, delete that test.

Some helpers do things that are hard to guess:

| File in `e2e/support/` | What it is for |
| --- | --- |
| `story.ts` | `story()`, `eventually()` and `press()`. `eventuallyEach()` runs a table of cases. |
| `settingsScreen.ts` | The settings. On a computer they are a window of their own, so go back with `inMainWindow()` to read a note. |
| `drawing.ts` | Writes down what a note looks like, one line for each block |
| `internet.ts` | Answers the plugin's downloads with files from this repository, or with no internet |
| `otherDevice.ts` | Changes `data.json` as a sync service does |
| `otherPlugins.ts` | Puts another plugin in the vault |
| `pdf.ts` | Exports a note to a real PDF, and reads its colors and pictures |
| `themes.ts` | Installs a theme, and changes it while it is on |

A step may prepare a callout with `addCallouts()`. Then it has to know that this is how a
callout arrives from another device, and not how a user makes one.

Two versions may differ in something that Obsidian does and the plugin cannot change. Use
`isOlderThan()` for that, and write down why.

The phone is Obsidian's computer app with the phone interface. A real phone can still differ.

### When Obsidian changes a callout

A callout that nobody changed follows Obsidian by itself, so when Obsidian draws it in another
way, no other story notices. `stories/obsidianDefaults.e2e.ts` keeps a list of how Obsidian
draws a callout without the plugin, and of the kinds it has. When it fails, the plugin did not
break. The message says what is different:

```diff
+   '.callout border-radius': '10px',
-   '.callout border-radius': '8px',
```

1. Look at the places that count on the old value:

   | What changed | Where the plugin counts on it |
   | --- | --- |
   | The place of the text, the gap after the icon | `css/alignmentCSS.ts` |
   | The strength of the background | `css/coreAccentShim.ts` |
   | Corners, padding, the place of the text, the title's weight, the icon's size | `theme/themeCalloutStrip.ts`, for a theme whose callout styles are switched off |
   | A kind, its color or its icon | `src/defaultCallouts.ts` |

2. Look at **Block callout style** in the settings, and read what the
   [user guide](../user-guide/06-global-styling.md) says about it.
3. Add the new version to the list, with only the values that changed. Leave the old versions as
   they are: the plugin still runs in them.

## Tests that check the code itself

Some tests read the source files. When one fails, its message says what to do.

| Test | What it checks |
| --- | --- |
| `repoSourceRules` | No English text in the code, no `any`, every listener is removed on unload, only four files use the network, and the [file size](#source-file-size). Also: no import circles, no export that nobody uses, and no comment that names a file or a function that is gone. |
| `repoStyles` | No `!important` and no `:has()` in `styles.css`. Every class there is used, and every class in use is there. |
| `releaseStyles` | The released `styles.css` has no comments, says the same as the source, and is under its limit |
| `repoGenerated` | Generated files are up to date |
| `repoScripts` | Every file that a script loads exists |
| `repoRelease` | The version files agree, and no command ID has changed. After a build, also the size of `main.js`. |
| `i18nDynamicKeys`, `localeContent`, `uiCopyEllipsis` | The [texts](45-translations.md) |
| `repoTestGate`, `repoLicenseDocs` | What the docs say about the tests and the license |

### Source file size

A file in `src/` may have at most 500 lines. Empty lines and comments do not count. When a
file gets too long, split it by what the parts do. A few old files are allowed to be longer.
They are listed in `scripts/source-size-exceptions.json`.

## Code formatting

Prettier decides how the code looks, and ESLint looks for mistakes. You do not need to do
anything:

1. VS Code formats a file when you save it, if you have the two extensions it recommends.
2. A Git hook formats and lints the files of each commit. `npm install` sets it up.
3. GitHub rejects code that is not formatted.

A commit that only changes formatting goes into `.git-blame-ignore-revs`. GitHub skips
it by itself. For your own `git blame`, run this once:
`git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## On GitHub

`lint.yml` runs on every push to `master` and on every pull request, with Node 22 and 24:
build, check that the language files are up to date, lint, formatting, tests.

`obsidian.yml` runs the stories: on every pull request, and every Sunday. The Sunday run is there
because Obsidian changes when this repository does not. You can also start it by hand on the
Actions page, with the version you want. When a step fails, the run keeps a picture of the
screen under **Artifacts**. On your own computer it is in `e2e/.screens/`.

Once a week, Dependabot opens a pull request if there is a new version of `obsidian` or
`eslint-plugin-obsidianmd`. The plugin store checks with these two, so new problems show up
here first.

## Pictures

The pictures of the interface in the docs, the README and the store are not screenshots.
Scripts run the plugin's real code in a browser and save what it draws as SVG. So after a
change in the interface the pictures are old, and nothing warns you.

| Pictures | Made by |
| --- | --- |
| The user guide | `node scripts/render-user-guide.mjs --all`, or the names of single scenes |
| The README | `scripts/render-readme-images.mjs`, `scripts/render-readme-features.mjs` |
| The store | The `scripts/render-store-*.mjs` files, then `scripts/export-store-webp.mjs` |

Some README pictures are cut from the store pictures, so make the store ones first.

What you need:

- **Playwright** with its Chromium. It is not in `package.json`. Put the path of a copy you
  have in `PLAYWRIGHT_MODULE`. With `BROWSER_EXECUTABLE` you can choose another browser.
- **Obsidian**, installed. The scripts read its stylesheet and icons from it. If they do not
  find it, put the path of its `.asar` file in `OBSIDIAN_ASAR`.
- **The AnuPpuccin theme**, for the pictures that show a theme. Install it in your vault, or
  put the path of its `theme.css` in `GUIDE_THEME_CSS`.
- **`cwebp`**, only for the last step of the store pictures.

Obsidian does not run here. These files stand in for it. They are separate from the ones in
`tests/support/`, so you can clean up the tests without breaking the pictures:

| File in `scripts/user-guide/` | What it gives |
| --- | --- |
| `obsidian-runtime.ts` | The controls of the `obsidian` module: buttons, toggles, menus, windows |
| `obsidian-api.ts` | The rest of that module, only what the pictures need |
| `settingsRenderer.mjs` | A settings page, drawn as Obsidian draws it |

A new version of Obsidian can change a picture even when the plugin did not change. To see only
your own change, draw with the version that the old pictures came from. If the new version puts
something in the wrong place, look in `vector-exporter.mjs`. It turns what the browser shows into
SVG, and it knows only the CSS that Obsidian used so far.

If a scene fails, its old picture stays as it was. So read the list of failed scenes at the
end. In most cases the scene in `scripts/user-guide/` still expects the old interface.

## Checking a website for real

`npm test` runs the website renderer on small examples. It cannot prove that a real site
accepts it. After a change in `src/web/`:

- **Quartz:** build the plugin, install it from `dist/quartz-plugin/` in a Quartz 4 and a
  Quartz 5 site, add the note that the panel wrote, and build the site.
- **Digital Garden:** build the plugin, copy `dist/garden-plugin/` to
  `src/plugins/callout-studio/` of a garden, add the note, and build.
- **Share Note** (after a change in `css/shareNoteCSS.ts`): run its server,
  [`note-sx/server`](https://github.com/note-sx/server), on your computer and share a note
  with it. Every block callout should show one icon, in its own color. You need a version of
  Share Note that also copies `document.adoptedStyleSheets`. Version 1.6.2 does not, so its
  pages have [none of the plugin's CSS](08-css-generation.md#one-sheet-per-window).

For Quartz and Digital Garden, look at a page in light and dark mode. Check that the search
and the RSS feed have no `[!` in them, and that the note did not become a page. Delete the
note and build again: the site must still build, with one `[Callout Studio]` line in the
log.
