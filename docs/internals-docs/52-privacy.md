# Privacy

Callout Studio sends nothing about you or your notes to anyone. It has no analytics. It only
downloads a few files, and this page lists all of them. It also says what the plugin reads,
changes and keeps.

## What is downloaded

| File | When | From | Size |
| --- | --- | --- | --- |
| A translation of the interface | After launch, if your language is missing or old. Also when you choose another language. | The plugin's GitHub repository | 90–175 KB |
| An icon library | When you press **Download**, or choose an icon from a library that is not here yet. Also at launch or after an import, when a callout uses an icon from it and the drawing is missing. | The plugin's GitHub repository | See below |
| One Material icon | When you choose it. Also at launch or after an import, when its drawing is missing. | Google Fonts | Very small |
| A font that shows the Material icons | When the icon picker shows them, once for each style | Google Fonts | 1–1.5 MB |

| Icon library | Size |
| --- | --- |
| Octicons | 385 KB |
| RPG Awesome | 640 KB |
| Font Awesome | 1.5 MB |
| Tabler | 1.7 MB |
| Simple Icons | 4.6 MB |

Files from the repository come through jsDelivr, a public download service. If that fails, they
come from GitHub itself.

- **Two downloads can start without a click:** the translation, and a missing drawing of
  an icon that you use (see the next point). With English there is no translation to
  download.
- **Icons that you already use can also be downloaded again.** This happens after an import, and
  at launch when a callout has lost the drawing of its icon.
- **The icon picker shows Material icons in two places:** in the Material library, and
  in **All sources**. If you hide Material under **Manage libraries**, its font is
  downloaded only when you open the icon picker for a callout that has a Material icon.
- **A request holds only the address of the file.** As with every download, the server sees your
  IP address.
- **Files from the repository are checked.** The plugin knows their exact size and checksum, and
  throws away anything else. Icons from Google have no checksum, so they are cleaned before they
  are drawn.

Without a network everything else works, and so does searching for icons.

## What it reads and changes

| What | When |
| --- | --- |
| Reads the notes that are open | Always. That is how it draws callouts. |
| Reads all notes | Only when you use something that needs it, such as **Scan for callouts**, **Find callouts**, replacing, converting or deleting |
| Saves a copy of a note outside the vault | Only when you choose **Save a copy for other apps**. The copy holds the whole text of the note. You choose where it goes. |
| Changes notes | Only when you choose an action that does it. An action that changes many notes asks first. The note for a website is updated by itself after you make it. |
| Reads the clipboard | Only when you press **Paste** while importing |
| Writes to the clipboard | Only when you copy or cut something with one of its buttons or menu items |
| Reads the settings of Callout Manager or Admonition | When you import from them |
| Looks for signs of a website | When you open the settings or **Publish to the web**. It checks which publishing service you use, and may read the settings of Quartz Syncer or Enveloppe. |

It never looks at files outside the vault, except a file that you choose to import or
export. It also keeps some data in the app's own storage on your device (see below).

## What it keeps

Everything stays in the vault or on your device. [Where data lives](19-where-data-lives.md) lists
every file.

- **Files in the vault go where the vault goes.** If you sync the vault, your settings are synced
  with it.
- **A copy of the settings stays on the device**, outside the vault, even after you remove the
  plugin. It is there to bring your settings back. Clearing the data of the Obsidian app deletes
  it.
- **Website files hold your callouts**: names, IDs, icons and colors. They are made only after you
  ask for them. From then on they are kept up to date.
- **Pictures that you add** are stored in the settings, so they are also in a backup that you
  export.

## Rules for new code

- **Use Obsidian's `requestUrl` for every request.** Only four files may do it.
  `tests/repoSourceRules.test.ts` lists them, and the servers that are allowed.
- **Download only what the user asked for.** The exceptions are the translation, and the
  missing drawing of an icon that a callout already uses.
- **It must work without a network.**
- **Never run code that was downloaded.**
- **Tell the users first.** Add a new download to this page and to the README of the repository.

## Where the code is

| File | What it downloads |
| --- | --- |
| `src/i18n/LocaleStore.ts` | Translations |
| `src/icons/PackDataStore.ts` | Icon libraries |
| `src/icons/packs/material.ts` | One Material icon |
| `src/icons/packs/materialFontDownload.ts` | The Material font |
