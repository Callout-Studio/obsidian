# Logging

What to do when something fails: write it to the console, tell the user, or both.

## Which one

| Use | When |
| --- | --- |
| `console.error` | Something is broken, or the settings could not be saved |
| `console.warn` | One thing failed and the plugin goes on without it, such as a download or a file it could not read |
| `console.debug` | Something small in the background. Nobody has to do anything. |
| `showNotice()` | The user has to know |

There is no special mode for development. Everything you log also reaches the console of every
user. So log failures, and not normal work. `console.log` and `console.info` are not used at
all.

## Writing a message

```ts
console.warn(`[callout-studio] could not read "${path}"`, error);
```

- **Start with the name of the plugin** in brackets. Some files write `[CalloutStudio]`, which
  is fine too.
- **Say what did not work**, and pass the error as it is. The console then shows where it came
  from.
- **Never log the text of a note.** The path is enough.

## When to tell the user

Show a notice when one of these is true:

- **The user asked for something, and it did not work.** Without a notice it looks as if
  nothing happened.
- **The user can lose something**, for example when settings are not saved.

Stay quiet when the user did nothing and can do nothing. If a translation cannot be downloaded
at launch, the interface is in English, and the next launch tries again. A notice would only
disturb.

A notice does not replace the log. The notice says what it means for the user, in simple words.
The log has the real error. The kinds of notices are in [The mascot](39-mascot.md#notices).

## Looking into a problem

Open the console with `Ctrl+Shift+I`, or `Cmd+Option+I` on a Mac, and filter it by `callout`.
You can also ask the plugin directly:

```js
const cs = app.plugins.plugins["callout-studio"];

cs.registry.getAll();            // every callout, with all its values
cs.registry.get("note");         // one callout
cs.settingsWriter.isFrozen;      // true when saving is paused
```

| The problem | Start here |
| --- | --- |
| Wrong color, icon or border | [Winning over themes and snippets](09-css-cascade.md) |
| A callout looks like its theme, or should | [Theme callouts](13-theme-callouts.md) |
| A heading or inline callout stays plain text | [Render roles](24-render-roles.md) |
| Settings are gone, or are not saved | [When saving is paused](22-paused-saving.md) |
| Callouts are plain on a website | [Publish to the web](43-publish-to-the-web.md) |
