# The callout registry

`CalloutRegistry` holds all the callouts and all the settings while the plugin
runs. Everything else reads from it.

## Reading

| Method | What it returns |
| --- | --- |
| `getAll()` | Every callout, including a preview and theme callouts |
| `getUserDefined()` | Callouts that are not built in and not from the theme |
| `getThemeProvided()` | Callouts that exist only because of the theme |
| `get(id)` | One callout, by its exact ID |
| `findByAlias(id)` | One callout, by an exact alias. It does not check the main ID. |
| `findByAttrId(value)` | The callout for an element on the page |
| `findByIdentity(id)` | The callout this ID would clash with |
| `themeOwns(def)` | Does the theme draw it? |

Use `findByAttrId()` when you draw something, and `findByIdentity()` when you
create or rename something. The second one ignores previews.

## Changing

| Method | What it does |
| --- | --- |
| `add(def)` | Adds a callout. Refuses if the ID is taken. |
| `update(id, changes)` | Changes only the fields you pass. Refuses an ID or a new alias that is taken. |
| `replace(id, def)` | Puts a whole new definition in its place. A field that you leave out goes back to its default. |
| `remove(id)` | Deletes a callout. Not for built-in ones. |
| `resetBuiltIn(id)` | Brings back Obsidian's version |
| `addPalette()`, `updatePalette()`, `removePalette()` | Saved palettes |
| `settingsChanged()` | Call it after you change `registry.settings` directly |

Each of these tells the listeners. The CSS, the open screens and the file follow by
themselves.

> [!WARNING]
> Do not change an object you got from the registry. Nothing will notice, and the
> change can be lost. Use `update()` or `replace()`.

## Several changes at once

```ts
registry.batch(() => {
	for (const def of imported) registry.add(def);
});
```

`batch()` tells the listeners once, at the end. Without it, 200 imported callouts would
mean building the stylesheet 200 times.

## Previews

The registry also has a slot for a callout that is being edited and is not saved
yet. `getAll()` includes it, because it needs CSS too. Lists for the user must not
show it. See [Previews](12-previews.md).

## What gets saved

`toSaveData()` builds the content of `data.json`:

- built-in callouts that are different from the original
- all other callouts, except those that come only from the theme
- the settings
- the drawings of icons in use

"Different from the original" is decided by `isCalloutModified()` in
`calloutCompare.ts`. It has a list of the fields to compare. If you add a field to a
callout, the build fails until you add it to that list. Without it, the user's
change to a built-in callout would be lost at the next launch.

## Clashes

Two callouts may not have the same ID, alias or attribute form. `add()` and a
rename refuse such an ID. When loading an old file finds a clash, it is repaired.
See [Loading and migrations](07-loading-and-migrations.md).

## Where the code is

| File | What it does |
| --- | --- |
| `src/manager/CalloutRegistry.ts` | The registry |
| `src/manager/calloutCompare.ts` | Is a built-in callout changed? |
| `src/manager/calloutIdForms.ts` | All the forms of an ID |
| `src/defaultCallouts.ts` | The built-in callouts |
