# Your images

Users can add their own pictures and use them as icons. In the app this library is
called **Custom Icons**. In the code its type is `image`.

## What is stored

Each picture is saved in `settings.userImages`:

| Field | What it is |
| --- | --- |
| `id` | A short random ID, such as `img-1a2b3c4d`. The callout stores this ID. |
| `name` | The file name, with its extension |
| `format` | `svg`, `png`, `jpeg` or `webp` |
| `svg` | The picture itself, **always as SVG text** |
| `width`, `height` | Its size |
| `monochrome` | The drawing has one color |
| `rev`, `addedAt` | A version number, and when it was added |

The pictures are part of `data.json`. So they sync, and they are included in an
exported file.

## Everything becomes SVG

| The user adds | What the plugin does |
| --- | --- |
| An SVG | Cleans it, and keeps it as a drawing. It stays sharp at any size. |
| A PNG, JPEG or WebP | Makes it smaller, up to 128 pixels, and puts it inside a small SVG as an `<image>` |

Because of this, the rest of the plugin sees an ordinary icon. It does not need to
know that a user's picture exists.

`importImageFile()` does this work. It never throws. For a bad file it returns a
reason, and the picker shows it.

The type of the file is read from its first bytes, not from its name. A `.png` that
is really a JPEG works.

## Cleaning an SVG

An SVG can hold scripts and links to the network. `sanitizeUserSvg()` keeps only shapes,
groups, gradients, masks, text, embedded pictures and safe `<style>` rules. Everything
that is not on its list is removed.

The check runs when a picture is added, again **every time the settings load**, and
again before the picture is drawn. That is because `data.json` syncs and can be
edited by hand, so an old check proves nothing.

If you want to allow a new element or attribute, the lists are in
`icons/userSvgProfile.ts`. `scripts/test-svg-security.mjs` tests them in a real
browser.

### Limits

| Limit | Value |
| --- | --- |
| File size | 5 MB |
| One SVG | 256 KB, 5,000 elements |
| All the pictures together | 50,000 elements, about 16.7 million pixels |

A picture that breaks one of the first two limits is not added. The picker does not check
the last row. Only an import does. When the settings load, a picture in `data.json` that
breaks any of the limits is skipped.

## Following the callout's color

A one-color logo looks best in the callout's color. A colorful one should stay as it
is. This is the **callout's** choice, in `icon.recolor`. So the same logo can follow
the color in one callout and not in another.

Only an SVG can do this. A photo would turn into a solid shape.

`followsCalloutColor()` is the only place that decides. If the answer is yes, the
picture becomes a stencil filled with the callout's color. If not, it is drawn with
its own colors.

The picture's `monochrome` only sets how the switch starts when the user picks it.

## Names and deleting

- The picker does not accept two files with the same name. It ignores upper and
  lower case.
- An import from Admonition cannot ask, so it adds a number: `logo (2).svg`. A backup
  matches pictures by their ID.
- When a picture is deleted, the callouts that use it are not changed. They show a
  pencil until the user picks another icon. The question before deleting says how
  many callouts use it.

## Changing the list

Always go through `registry.setUserImages()`. It saves the list and also updates the
copy that the icon code reads. If you change `settings.userImages` directly, the
picture is saved, but nothing can draw it until the next start.

There is one such copy, for the whole plugin. Some code makes a second `CalloutRegistry` to work
something out, such as what a backup holds. It must use `new CalloutRegistry({ scratch: true })`.
Then that registry leaves the copy alone, and the user's pictures stay on the screen. A test
checks that only `main.ts` makes a registry without it.

## Where the code is

| File | What it does |
| --- | --- |
| `src/icons/userImageImport.ts` | Turns a file into a picture |
| `src/icons/svg.ts`, `userSvgProfile.ts`, `svgCss.ts` | Cleaning |
| `src/icons/rasterSafety.ts` | Checks a picture's size before opening it |
| `src/utils/userImages.ts` | Checks the list on load, names, limits |
| `src/icons/packs/userImages.ts` | The library, and `followsCalloutColor()` |
| `src/settings/iconpicker/ImagePanel.ts` | Adding and deleting in the picker |
