# Callout Studio internals

- **New to the code?** Read [01](01-overview.md) to
  [10](10-editor-integrations.md) in order. The other chapters stand alone.
- **Opening a pull request?** [`CONTRIBUTING.md`](../CONTRIBUTING.md) has the
  process, [Extending](24-extending.md) lists every place a change has to land,
  and [Common pitfalls](25-common-pitfalls.md) the traps.
- **Writing a theme?** See the
  [compatibility guide](18-theme-callout-discovery.md) for theme authors.
- **Checking privacy?** [Privacy and permissions](27-privacy-and-permissions.md)
  covers vault access, network requests and storage.
- **Calling the plugin from another one?** [`API.md`](../API.md) is the contract.
- **Only using the plugin?** The [user guide](../user-guide/README.md) is the place.

## Core concepts - read in order

The mental model: what the plugin is, how its pieces fit together, and the
mutate → CSS → repaint loop everything else builds on.

| File | What it covers |
| --- | --- |
| [01-overview.md](01-overview.md) | What the plugin does, the three callout render roles, and the project's own vocabulary - read this first. |
| [02-architecture.md](02-architecture.md) | The component map, who owns state vs. who operates on it, and the core mutate → CSS → repaint data-flow loop. |
| [03-plugin-lifecycle.md](03-plugin-lifecycle.md) | `onload()` walked step by step in its real order, and `onunload()` cleanup. |
| [04-data-model.md](04-data-model.md) | Every persisted type (`CalloutDefinition`, `PluginSettings`, …) and the callout-id normalization rules. |
| [05-callout-registry.md](05-callout-registry.md) | The single source of truth: CRUD, load-time migrations, the built-in-deference mechanism, the live-preview slot. |
| [06-css-generation.md](06-css-generation.md) | How the registry becomes a stylesheet: one sheet in every window, icon painting, a page shared with Share Note, theme ownership and selector escaping. |
| [07-persistence-and-caching.md](07-persistence-and-caching.md) | What is stored in `data.json`, device storage and vault caches; what is runtime-only; the startup CSS snapshot. |
| [08-settings-sync-and-recovery.md](08-settings-sync-and-recovery.md) | Saving and sync authorization, the recovery incident and repair, causal merges, verified writes, checkpoints and backups, recovery UI, provider differences, and edge cases. |
| [09-render-roles.md](09-render-roles.md) | The token grammar, and how heading/inline callouts render in Live Preview, Reading view and on a published site (one renderer, a host per service). |
| [10-editor-integrations.md](10-editor-integrations.md) | Autocomplete, wrap/unwrap, built-in command registration and availability, custom commands, the right-click menu, Outline/link cleanup, the landing flash. |

## Subsystems - reference, as needed

Independent of each other and of reading order. Go straight to the one
covering whatever you're touching.

| File | What it covers |
| --- | --- |
| [11-vault-discovery.md](11-vault-discovery.md) | Manual discovery, durable results, statistics, replace-in-vault, and the delete flow. |
| [12-color-system.md](12-color-system.md) | The translucent-tint nesting invariant, palette derivation and baking, the Obsidian 1.13 colour-format split. |
| [13-icons.md](13-icons.md) | The icon-pack model, fetch/cache/verify pipeline, rendering, SVG sanitization, and "Your images." |
| [14-callout-editor.md](14-callout-editor.md) | The edit/create modal: the concrete-form-vs-optional-field tension, the live preview, validation, and save pipeline. |
| [15-import-export.md](15-import-export.md) | The JSON backup format and validator, the CSS-snippet export, the website export and its per-service targets, and the Callout Manager / Admonition importers. |
| [16-settings-ui-and-modals.md](16-settings-ui-and-modals.md) | What the settings tab's rows are made of (the callout row and its menus, the signals that redraw it, the scan), the two vault sidebars, the shared modal chrome and autofocus, how controls take Obsidian's colours, the individual modals, and how reduced motion is honoured. |
| [17-i18n.md](17-i18n.md) | How `t()` resolves strings, the locale download/verification pipeline, and the contribution workflow. |
| [18-theme-callout-discovery.md](18-theme-callout-discovery.md) | How the active theme's callout types are found, read back and represented - and the compatibility guide for **theme authors**. |
| [19-upgrading-manual-discovery.md](19-upgrading-manual-discovery.md) | Released 2.12.x compatibility, verified one-time recovery archives, and safe removal of legacy local discovery state. |
| [20-declarative-settings.md](20-declarative-settings.md) | The settings tab as a tree Obsidian 1.13+ draws and indexes for search: the renderer's rules, the plugin's types, saving a control without `saveData`, keeping the tree current (signals, signature, the visit), every page part by part, never throwing, and the test renderer. |
| [21-brush-mascot.md](21-brush-mascot.md) | The paintbrush icon with a face: a frame as numbers, animations as data, holds that stack and hand over, drawing frame by frame in the right window, the theme's grey and accent, reduced motion, every place it appears, and how the settings' empty lists get a live one. |

## Shipping a change

Build/release mechanics, the public API's implementation guarantees,
step-by-step extension checklists, and a concentrated list of traps this
codebase has already been bitten by once.

| File | What it covers |
| --- | --- |
| [22-build-test-release.md](22-build-test-release.md) | Build tooling, code formatting, the test harness and what it can't see, CI, and the release process. |
| [23-public-api.md](23-public-api.md) | How the read-only public API is actually enforced - real privacy, frozen copies, the committed-state guarantee. |
| [24-extending.md](24-extending.md) | Step-by-step checklists for adding a setting, a command, a callout field, a menu item, an icon source, and more. |
| [25-common-pitfalls.md](25-common-pitfalls.md) | Concentrated warnings: state sync, id normalization, helpers that must always be used, mobile quirks, backward compatibility. |
| [26-logging-and-diagnostics.md](26-logging-and-diagnostics.md) | Every `console.debug`/`warn`/`error` call site, the policy behind which one and when to use a `Notice` instead, and why there's no centralized logger. |
| [27-privacy-and-permissions.md](27-privacy-and-permissions.md) | Vault access, network requests, downloaded assets, local storage, and the privacy boundaries around each one. |
