# Release and docs sites

How a new version reaches users, and how these docs become a website. Only the maintainer
needs most of this page.

## Manual installation from a release

1. Download `main.js`, `manifest.json` and `styles.css` from the
   [latest release](https://github.com/Callout-Studio/obsidian/releases/latest).
2. Put them in `<vault>/.obsidian/plugins/callout-studio/`.
3. Restart Obsidian, and turn on **Callout Studio** in **Settings → Community plugins**.

The plugin needs Obsidian 1.13.4 or later.

## Releasing a version

Use the `$release` skill (`.agents/skills/release/SKILL.md`). It does all of this:

1. Checks that the branch, the files and the tests are ready.
2. Changes the version in `manifest.json`, `package.json`, `package-lock.json` and
   `versions.json`, in one commit.
3. Pushes the commit, and then a tag such as `3.3.0`. There is no `v` before the number.
4. Waits for GitHub to build a draft release.
5. Writes the release notes and publishes it.

> [!IMPORTANT]
> Do not change the version by hand, and never as part of another change.

The tag starts `release.yml`. It builds everything again from the tag, and stops if:

- the tag and the version files do not agree
- the build, the lint or a test fails
- the language files are not up to date. They are downloaded from the tag, so they must be
  exactly the ones that this build expects.
- `main.js` or `styles.css` is larger than its limit. The limits are close to the real size on
  purpose, so that a large import is noticed. Raise one only when a feature is worth it.

## The lowest Obsidian version

`minAppVersion` in `manifest.json` says which Obsidian the plugin needs. Raise it in its own
commit, just before the release that needs it, and after you tried the plugin on that
version.

The linter knows this version, and reports every Obsidian function that is newer. If you
need such a function, check that it exists before you call it, and do something else when it
does not. The plugin does this for `app.setting.openPagePath`, which not every version has.

## The repository's address

The repository is `Callout-Studio/obsidian`. Until November 2026 it was
`Niv20/obsidian-plugin-callout-studio`.

Installed versions download translations and icon libraries from the repository. Versions up
to 3.1.0 still use the old address. That works only because GitHub forwards it.

> [!CAUTION]
> Any of these would break old versions for good:
>
> - **creating a repository at the old address.** The forwarding would stop.
> - **renaming or deleting the `Niv20` account.** Someone else could take the name.
> - **deleting or moving a tag**, or rewriting the history of `master`.

Published versions also link to `LICENSE`, `docs/THIRD-PARTY-NOTICES.md` and
`docs/CONTRIBUTING.md` on `master`. Do not move these files.

## The two site plugins

The Quartz plugin and the Digital Garden plugin are released from
[their own repositories](44-web-targets.md#the-two-site-plugins). Release them when the
format of the note changes, or what the renderer draws. The renderer is `src/web/` and the
[code it shares with the editor](44-web-targets.md#one-renderer-three-places).

| Step | Quartz | Digital Garden |
| --- | --- | --- |
| 1. Raise the version in | `web-plugins/quartz/package.json` | `web-plugins/digital-garden/garden-plugin.json` |
| 2. Build | `npm run quartz:build` | `npm run garden:build` |
| 3. Replace the files in its repository with | `dist/quartz-plugin/` | `dist/garden-plugin/`, but keep `screenshot.png` |
| 4. Publish a GitHub release with the tag | `v` + the version | `v` + the version |

These tags do have a `v`.

**When the note's format changes, release the site plugin first**, and the Obsidian plugin
after it. A site plugin that is too old does not read a newer note. It says so in the build
log, and the callouts stay as text.

A Quartz site stays on the version it installed, until its owner updates it. So write in the
release notes when an update is needed.

## The docs sites

Both guides are also websites. The pages stay in this repository. Three other repositories
turn them into sites:

| Repository | What it is |
| --- | --- |
| `Callout-Studio/docs` | The site of `docs/user-guide/` |
| `Callout-Studio/internal-docs` | The site of `docs/internals-docs/` |
| `Callout-Studio/docs-theme` | What both sites share: the look, and the scripts that build them |

A push to `master` that changes one of the two folders starts a workflow here. It writes the
new commit into `source-commit.txt` of the site's repository, and that builds the site. A
push to `docs-theme` builds both sites again.

It uses deploy keys, stored as the secrets `DOCS_SITE_DEPLOY_KEY` and
`INTERNAL_DOCS_SITE_DEPLOY_KEY`. They do not expire.

### Writing a page

- **The first `# ` heading is the title** of the page.
- **Every page needs a row in a table of the `README.md`.** These tables are the menu of the
  site. A page without a row is listed under *More*.
- **The number in the file name is the order.** Keep the same order in the tables.
- **Do not end a page with a link to the next one.** The menu already does that.
- **The file name is the address of the page.** If you rename a page, add its old name to
  `redirects` in the site's `site.json`. Otherwise old links break.
- **Link to code with a normal relative link.** The site turns it into a link to that file
  on GitHub.

GitHub's alerts, such as `> [!NOTE]`, become callouts on the site. A code block that starts
with ` ```md preview ` also shows what its callouts look like in a note.

To see the site on your computer, run `./dev.sh internal` in `docs-theme`, or `./dev.sh`
for the user guide. The top of that file explains the setup.
