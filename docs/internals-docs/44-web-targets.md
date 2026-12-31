# Callouts on a website

How a callout is drawn on a published site. For what the plugin writes into the vault,
read [Publish to the web](43-publish-to-the-web.md) first.

## One renderer, three places

`src/web/core.ts` finds `[!id]` in finished HTML and builds the same pills and heading
callouts that a note has. It is one piece of code for all three services. Only the place
where it runs is different:

| Service | Where it runs | The file |
| --- | --- | --- |
| Obsidian Publish | In the reader's browser | `web/browser.ts` |
| Quartz | While the site is built | `web/static/quartz.ts` |
| Digital Garden | While the site is built | `web/static/garden.ts` |

Building is better. The callouts are then part of the page, so search, RSS and readers
without JavaScript get them too.

`core.ts` does not know Obsidian, and must never import it. It shares with the editor:

- the code that finds tokens (`editor/calloutTokens.ts`)
- the code that reads the start of a line (`markdownPrefix` in `editor/markdownContainers.ts`)
- the code that finds the end of `{…}` (`editor/inlineContent.ts`)
- the rules for IDs and labels (`utils/calloutId.ts`)
- the CSS class names (`editor/tokenClasses.ts`)

Everything else comes from the snapshot in the user's file.

> [!IMPORTANT]
> A build has no browser, so it has no DOM. `liteDom.ts` is a very small one, with only
> what `core.ts` uses. If you use another DOM function in `core.ts`, add it to `liteDom.ts`
> too. `tests/webRuntime.test.ts` runs every case on both.

## What is different from a note

- **An escaped token is drawn.** In finished HTML, `\[!tip]` and `[!tip]` look the same.
- **The theme is not there.** Every callout has the look the user gave it.
- **Only the text of the note is changed.** Menus and search results are left alone. In a
  table of contents, `[!tip]` is removed from the text.
- **The site's own buttons in a heading**, such as a link icon, are not part of the title.
- **A token at the start of a quote is left alone.** It is a block callout, and the site
  draws it.

## Block callouts are only CSS

The site already draws `> [!tip]`. It just does not know the user's colors and icons. So
`webBlockCSS.ts` writes rules for the element that the site made. Each site reads its
color in its own way:

| Service | How it reads a color |
| --- | --- |
| Quartz | `--color`, `--border` and `--bg` |
| Obsidian Publish | `--callout-color`, as a color |
| Digital Garden | `--callout-color`, as three numbers: `68, 138, 255` |

- **The selector has `.callout` twice.** So our rule wins over the site's own rule, no
  matter which one comes first.
- **Nothing is `!important`**, except the first line of a closed callout without a title. The
  owner of the site can still change a callout with simple CSS.
- **A built-in callout that the user never changed** keeps the site's own look.

The [layout words](11-unknown-callouts-and-metadata-colors.md#layout-words) are in these rules too.

Dark rules are written with `.theme-dark`. For Quartz, `targets.ts` replaces it with
`[saved-theme="dark"]`.

## The note

For Quartz and Digital Garden, the snapshot travels in a note:

````markdown
---
dg-publish: true
callout-studio-web: 1
---
# READ THIS

> [!question] What does this file contain?
> …

```callout-studio-web
sha256:4f1c…
eyJ2ZXJzaW9uIjoxLCJoZWFkaW5nIjp0cnVl…
```
````

- **The property is the note's identity**, not its name. The user can rename the note or
  move it. The number is the version of the format. Only our Quartz plugin works in
  another way: it looks for the usual file name first, and then for the code block.
- **The data is base64 in a code block.** Publishing tools change links, tags and comments
  in a note, but they leave code blocks alone.
- **The fingerprint** shows if the data was damaged or edited. Then the site does not use
  it, and says so in the build log.
- **The note is never a page on the site.** In Quartz it is a draft, and our Quartz
  plugin filters it out too. In Digital Garden, our garden plugin tells the build to skip
  it.

If anything goes wrong, the site is still built, and the callouts stay as text. The build
log has a line that starts with `[Callout Studio]`.

## The block in the Publish files

`publish.js` and `publish.css` belong to the user. The plugin owns only the part between
two markers:

```css
/* callout-studio:start — …
 * fingerprint: 4f1c… */
.callout.callout[data-callout="recipe"] { … }
/* callout-studio:end */
```

Everything outside the markers is never touched. If the end marker is missing, the
plugin writes nothing, because it cannot know where its part ends. If the start marker
is missing, the file has no block for the plugin, and the button in the panel adds a new
one at the end.

## The two site plugins

Our Quartz plugin and our garden plugin have their own repositories, because the sites
install a whole repository. But their code lives here:

| | Quartz plugin | Garden plugin |
| --- | --- | --- |
| Fixed files | `web-plugins/quartz/` | `web-plugins/digital-garden/` |
| Build | `npm run quartz:build` | `npm run garden:build` |
| Result | `dist/quartz-plugin/` | `dist/garden-plugin/` |
| Repository | `Callout-Studio/quartz` | `Callout-Studio/digital-garden` |

They hold nobody's callouts. Every site installs the same plugin, and it reads the user's
callouts from the note. How to release them is in
[Release and docs sites](47-release-and-docs-sites.md).

In Quartz the order of plugins matters. Ours must come after the one that gives headings
their IDs, and before the one that makes the description and the search text.

## Adding a service

1. In `targets.ts`, add its ID to `WebTargetId` and `WEB_TARGET_IDS`, and its files to
   `targetFiles()` and `targetPaths()`. Add it to `REFRESHES` in `autoUpdate.ts` too.
   Without that, its files are never updated by themselves.
2. If code can run in a new place there, write a host for it. `core.ts` does not change.
3. Add its color variables to `webBlockCSS.ts`.
4. Add its steps to `webChecklist.ts`, and their texts to `webPanelCopy.ts`.
5. Add its signs to `detectService.ts`.

A fourth target, one script for any other site, was built and then removed. The skill
`web-target-another-site` explains how it worked.

## Where the code is

| File | What it does |
| --- | --- |
| `src/web/core.ts` | The renderer |
| `src/web/webBundleData.ts` | The type of the snapshot |
| `src/web/browser.ts` | Obsidian Publish |
| `src/web/static/quartz.ts`, `hastBridge.ts` | Quartz, and its HTML tree |
| `src/web/static/garden.ts`, `eleventy.ts` | Digital Garden |
| `src/web/static/liteDom.ts`, `htmlFragment.ts` | The small DOM, and HTML in and out of it |
| `src/web/static/webNote.ts`, `quartzNote.ts`, `gardenNote.ts` | The note |
| `src/manager/web/managedBlock.ts` | The block in the Publish files |
| `src/manager/css/webBlockCSS.ts` | The rules for block callouts |
| `scripts/lib/webAssets.mjs` | Builds the renderer into `main.js` as text |
