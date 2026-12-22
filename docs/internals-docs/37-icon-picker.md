# The icon picker

The window where the user chooses an icon, and the list of icon libraries. For where
the drawings come from, read [Icons](17-icons.md) first.

## Opening it

```ts
const icon = await new IconPicker(plugin, currentIcon).openAndWait();
// null when the user cancels
```

It opens on the library of the current icon. If there is no current icon, it opens on
**All sources**.

**Confirm** gets the drawing before the window closes. So whoever opened the picker
can show the icon at once.

## The parts

| Part | File |
| --- | --- |
| The window: library menu, selected icon, **Confirm** | `IconPickerModal.ts` |
| The search and the icons of one library | `PackPanel.ts` |
| The user's own images: add and delete | `ImagePanel.ts` |
| The grid of icons | `IconGrid.ts` |
| Searching all the libraries together | `allSources.ts` |

`PackPanel` knows almost nothing about specific libraries: only Material's font has code
of its own. The rest is in the library's `IconPack`: the search text, the filters, the
notice to show. So a new library appears in the picker without changes here. If it has a
style filter, also add it to `variantsFor()` and `saveVariants()` in
`IconPickerModal.ts`.

**All sources** uses the same trick. `createAllSourcesPack()` puts several libraries
together and returns an `IconPack`, so the panel treats it as one more library.

## Which libraries are in the menu

`icons/iconLibraries.ts` decides:

- **A library that must be downloaded** is in the menu when all its files are on this
  device.
- **The others** (Lucide, Material, Emoji, Custom Icons) are there unless the user
  hid them.

At least one library always stays.

There is one exception. A callout can use an icon from a library that this device
does not have. When the user edits that callout, its library is in the menu too,
under its own heading, **Deleted library** or **Current icon**.

## Managing the libraries

The same list appears in two places:

- the **Manage icon libraries** window, opened from the picker
- the **Icon libraries** page in the settings

`IconLibrariesView.ts` draws both. Every change is saved at once.

**When a library is deleted:**

- If callouts use it, the plugin asks first and lists them. They keep their icons,
  because each callout has [its own copy](17-icons.md#from-picking-an-icon-to-seeing-it).
- The icon in an open callout editor counts too, even before Save. The picker tells
  the window about it (`editing`).
- The settings page cannot see an open editor. So while one is open, the page does
  not delete anything, and says why.

After the window closes, the picker rebuilds its grid only if something it shows has
changed. Otherwise the list would jump to the top for no reason.

## What it remembers

| What | Where |
| --- | --- |
| The style and weight of Material, and the style of Font Awesome and Tabler | `data.json`, so it syncs |
| The order of the libraries, and what is hidden | `data.json` |
| The last category, and the emoji skin tone | This device only |
| Which libraries are downloaded | This device only |

## Network

Searching never uses the network. These do:

- pressing **Download**
- pressing **Confirm** on an icon whose drawing is not here yet
- showing Material's icons: the grid needs a Google font, once per style

The last one also happens in **All sources**, as long as Material is one of the
libraries in it. See [Privacy](52-privacy.md).

## Keyboard

The grid is one stop for the Tab key, and the arrow keys move inside it. In a
right-to-left language the left and right arrows are swapped. `IconGrid` always keeps
exactly one cell with `tabindex="0"`. If you change which cells are on the screen, end
with its `syncTabStop()`, as the other methods there do.
