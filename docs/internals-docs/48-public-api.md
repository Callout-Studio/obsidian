# The public API

Other plugins can ask Callout Studio which callouts the user has. If you write such a
plugin, read [API.md](../API.md). This page is about the code behind it.

## What it offers

```ts
const api = app.plugins.plugins["callout-studio"]?.api;
```

| Member | What it gives |
| --- | --- |
| `version` | `2` |
| `getCallouts()` | The ID, name and extra IDs of every callout |
| `getCalloutsDetailed()` | The same, with colors, icon and folding |
| `getCallout(id)` | One callout, or `undefined` |
| `onChange(callback)` | Tells you when something changed. Returns a function that stops it. |

These five members are everything, and all of them only read.

The plugin sets `api` late in its start. That is why `API.md` tells other plugins to ask for
it only when the layout is ready.

## What the code must keep true

- **Only copies go out.** Every answer is a new, frozen copy. If another plugin held a real
  callout, it could change it by mistake, and nothing would be repainted or saved.
- **Nothing else can be reached.** The plugin itself is in `#plugin`, a field that is really
  private. TypeScript's `private` is gone after the build, so it protects nothing. For the
  same reason, the function that builds the list is outside the class.
- **Only saved callouts.** A callout that is still being edited is not in the answer.
- **`getCallout()` never guesses.** It ignores upper and lower case, everything after `|`,
  and the difference between spaces and dashes. For an ID that nobody defined it returns
  `undefined`, and not the fallback callout.
- **A missing value is a missing key.** A callout without a background color has no
  `bgColorLight` at all.
- **`onChange` passes nothing.** The other plugin reads the list again. One action of the
  user can call it more than once.

## `themeStyled`

This is `true` when the theme draws the callout under all its IDs. The colors and the icon in
the answer are then the saved ones, and not what is on the screen. See
[Theme callouts](13-theme-callouts.md).

## What is not in it, and why

| Not in the API | Why |
| --- | --- |
| Creating and changing callouts | Adding callouts once existed. A callout that another plugin had added stayed in the settings when that plugin was gone, because nothing cleaned it up. |
| Opening our windows | They can change at any time |
| The drawings of icons | Only Lucide icons work everywhere, with Obsidian's `setIcon()` |
| Wrapping text in a callout | Every plugin wants it a little different. `src/editor/CalloutBlockTools.ts` is free to copy. |

## Adding a member

1. Add it to `src/api/types.ts`. These types are not `CalloutDefinition`, on purpose. Our own
   data can change, and the API stays the same.
2. Write it in `src/api/PluginAPI.ts`. Return frozen copies.
3. Describe it in `docs/API.md`.
4. Add it to `tests/publicApiContract.test.ts`. The test fails if the API has a member that is
   not on its list.

**Do not raise `version` for something new.** Other plugins check whether a member exists.
Raise it only when you change or remove something.

## Where the code is

| File | What it does |
| --- | --- |
| `src/api/PluginAPI.ts` | The API |
| `src/api/types.ts` | Its types |
| `src/utils/usableCallouts.ts` | `committedDefinitions()`: which callouts are listed |
| `docs/API.md` | The guide for other plugins |
| `tests/publicApi.test.ts`, `publicApiContract.test.ts` | The promises above, as tests |
