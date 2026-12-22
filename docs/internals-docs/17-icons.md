# Icons

Where icons come from, how the plugin gets the drawing of an icon, and the one
function that puts it on the page.

## What a callout stores

A callout stores only a small reference, never the drawing:

```ts
interface CalloutIcon {
  type: IconPackId;   // "lucide", "material", "fa-brands", …
  value: string;      // the icon's name in that pack
  style?: string;     // Material only
  weight?: number;    // Material only
  recolor?: boolean;  // the user's own images only
}
```

## The libraries

The user sees nine libraries. They get their drawings in different ways:

| Library | How the drawing arrives | `kind` in the code |
| --- | --- | --- |
| Lucide | Obsidian draws it | `builtin` |
| Emoji | It is a character, not a drawing | `glyph` |
| Material Symbols | One small download per icon, from Google Fonts | `perIconRemote` |
| Tabler, Font Awesome, Octicons, RPG Awesome, Simple Icons | One download for the whole library | `bundledRemote` |
| Custom Icons | The user's own files. See [Your images](18-your-images.md). | `local` |

**A library is not always one file.** Font Awesome has three files (solid, regular,
brands) and Tabler has two (outline, filled). So the code has two kinds of IDs:

- `IconSourceId` is a library, as the user sees it: `fa`.
- `IconPackId` is one file of drawings: `fa-solid`, `fa-regular`, `fa-brands`.

A callout always stores the second one. When you look for a drawing or a file, use
`icon.type`, never the library's ID.

**Searching works offline.** The names of the icons ship inside `main.js`, except the
Lucide names, which come from Obsidian. Only the drawings are downloaded.

## From picking an icon to seeing it

1. The user picks an icon and presses **Confirm**.
2. `IconService.ensureArtwork()` gets the drawing, and downloads it if needed.
3. The drawing is copied into `data.json`, in `iconSvgCache`.
4. From now on the callout is drawn from that copy.

The copy is the important part. `data.json` syncs, so a second device shows the icon
without having the library. And when the user deletes a library, the callouts that
use it keep their icons.

> [!IMPORTANT]
> Drawing an icon never starts a download. `resolveSvg()` looks in `data.json`, then
> in the libraries that are already loaded. If it finds nothing, the page shows a
> placeholder.

When the plugin starts, it also repairs: if a callout's drawing is missing, the
plugin tries to get it again. The same happens after an import.

## Library files

`PackDataStore` downloads a library into the plugin's folder, as
`icon-packs/<id>.json`. The file must match the size and the SHA-256 that ship with
the plugin. This is checked after the download and again every time the file is read,
because the folder may sync and anyone can change a file in it.

These files are not in `data.json` and belong to one device. The order of the
libraries, and which ones are hidden, do sync.

Before a library is deleted, `deleteLibrary()` makes sure that every icon in use has
its copy in `data.json`. Only then does it remove the files.

## Drawing an icon

On the screen, the icon of a block callout comes from
[the stylesheet](10-icon-painting-and-pdf-export.md). Everywhere else the icon is an
element. `renderIconInto()` in `icons/renderIcon.ts` draws it for heading and inline
callouts, lists, menus and the copy for print:

```ts
renderIconInto(el, def.icon, resolver, {
  role: "regular",
  fill: "currentColor",
  missing: { kind: "placeholder", lucideId: "image-off" },
});
```

It never throws. It also cleans every SVG before it goes into the page, and gives
the IDs inside it new names, so two copies of one icon cannot affect each other.

Do not build an icon by hand. You would lose the cleaning and the placeholder.

## Things to know before you change this

- **`cacheVariant()` must name everything that changes the drawing**, except the
  icon's name. For Material that is the style and the weight. If something is
  missing, two different drawings share one place in `data.json`, and one of them is
  shown for both.
- **Lucide names have two spellings.** Obsidian lists `lucide-book`, but many saved
  icons say `book`. Store the name as Obsidian gave it. To compare two icons, use
  `iconsEqual()`.
- **Tabler's outline icons are made of lines**, not of filled shapes. They must not
  be filled, or they turn into blobs.
- **Material previews are different.** The grid in the picker uses a Google font, so
  that it does not download thousands of drawings. See
  [Privacy](52-privacy.md).

## The plugin's own icons

Four icons were drawn for the plugin itself: Quick insert, Find callouts, Convert to
standard Markdown, and Publish to the web. They are in `icons/uiIcons.ts`, and
`registerUiIcons()` adds them to Obsidian when the plugin loads.

## Where the code is

| File | What it does |
| --- | --- |
| `src/icons/registry.ts` | The list of libraries |
| `src/icons/packs/` | One file per library |
| `src/icons/IconService.ts` | Gets drawings, repairs, deletes libraries |
| `src/icons/PackDataStore.ts` | Library files: download, check, read |
| `src/icons/IconFetchManager.ts` | Material's drawings, one by one |
| `src/icons/resolver.ts` | Finds a drawing that is already here |
| `src/icons/renderIcon.ts`, `svg.ts` | Puts it on the page |
| `src/icons/iconLibraries.ts` | Which libraries the picker offers, and their order |
| `src/icons/data/*.index.ts` | The names of the icons. Made by a script. Do not edit. |
| `src/icons/data/packManifest.ts` | Sizes and SHA-256. The script prints them, and you copy them here. |

To add a library, see [Extending the plugin](49-extending.md).
