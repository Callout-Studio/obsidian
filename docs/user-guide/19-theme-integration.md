# Theme integration

Callout Studio works with your Obsidian theme without fighting its styles.

## Callouts from your theme

Some themes add callout types of their own, or restyle Obsidian's built-in ones. Callout Studio detects them and lists them under **Callouts from your theme**.

![Theme callouts detected from the AnuPpuccin theme](../../assets/user-guide/theme-callouts.svg)

**Your theme stays in charge of these.** Callout Studio doesn't override its color, icon, border or layout. To change that, see [Turning your theme's callout styles off](#turning-your-themes-callout-styles-off).

- A built-in callout, or one you made, is listed here only while the theme really changes how it looks.
- A type the theme adds is listed while the theme provides it.
- [Quick Insert](11-quick-insert.md) can filter to these callouts, under your theme's name.

<details>
<summary>When does a theme rule count?</summary>

A rule that changes nothing you can see doesn't count: one behind a theme option that is off, or one that repeats Obsidian's own look. Callout Studio keeps drawing that callout with your design.

Turn the option on in **Style Settings** and the callout moves here at once. Turn it off and it comes back. Some themes keep a whole group of types behind one option, such as Retroma's retro callouts. They are listed only while it is on.

Some rules can't be checked: ones that apply only in notes with a certain `cssclasses` value, in embeds, on hover or on narrow windows. Those callouts stay with your theme.

The Quick Insert filter is named **Theme callouts** when the theme has no name. It is hidden when your theme owns no callouts.

</details>

<details>
<summary>What happened to the setting that let one callout yield to your theme?</summary>

Older versions had a setting that let a single callout yield to external CSS. It was removed: your theme and snippets already take part in Obsidian's normal styling, so the setting added nothing.

</details>

## Read-only theme callouts

You can't edit a callout your theme draws. Its row has no color picker or other controls.

- Click the **eye** to preview it.
- Its three-dot menu still has **Replace in vault** and **Convert uses to plain text**.

To change its look, use the community **Style Settings** plugin if the theme offers a setting for it. Otherwise the theme's CSS must change.

<details>
<summary>Duplicate a callout of yours that the theme restyles</summary>

If you saved the callout in Callout Studio, its menu also offers **Duplicate**. It copies your saved style under a new ID, so the copy may look different from the theme's version.

On Obsidian 1.14 and later, **My callout types** opens and the new row flashes. On 1.13, you stay on this page and find the copy in **My callout types**.

Callouts that only the theme provides can't be duplicated.

</details>

## Turning your theme's callout styles off

Open **Callouts from your theme** in **Settings → Callout Studio**. At the top, turn off **Use your theme's callout styles**. It is on by default.

While it is off, **Callout Studio draws every callout**:

- Callouts your theme restyled are yours to edit again, in all three formats, with their commands.
- Built-in callouts you didn't change get Obsidian's original colors, icons and shape.
- Your own **Block callout style** settings (under **Global styling**) still apply.
- Types that only your theme defines are gone from the lists. In notes, they take the [fallback appearance](05-fallback-styles-and-discovery.md#choose-the-fallback-appearance).
- Your theme still styles everything else, such as fonts, text colors and the page. Your CSS snippets still apply.

Turn the switch back on and your theme returns at once. Nothing in your notes or theme files changes.

<details>
<summary>Exactly what is switched off</summary>

Everything your theme did to callouts: colors, icons, stripes, borders, backgrounds, shadows, decorations and layouts, its **Style Settings** options for callouts, and its metadata variants such as `[!note|wide]`. Its words also leave the list after `|`.

Shape means corners, padding, where the text starts, title weight, icon size and how the background tint blends with the page, even when your theme changes these for the whole app. The corners, the padding and where the text starts are those of your version of Obsidian.

This covers every window, including pop-outs, the settings window and PDF export. Callout Studio switches the rules off only in the copy Obsidian loaded.

On a phone, the first moment after Obsidian starts can still show your theme's callouts, because the first note is drawn before plugins load.

</details>

<details>
<summary>Theme types that were saved by a scan</summary>

A type that **Scan for callouts** saved because a note uses it is yours. It moves to **My callout types**.

Earlier versions of the scan saved every type your theme defines, even unused ones. Those move there too. Delete the ones you don't want. A later scan doesn't add them back unless a note uses them.

</details>

<details>
<summary>The settings row while it is off</summary>

The row that opens the page says **Off** instead of a count, so you can still get there and turn the switch back on.

Obsidian's **Search settings…** finds the page by its name, but not the switch inside it.

</details>

## Your callouts in your theme's layout

Callouts you create follow your theme's general callout layout.

For example, some layouts color only the title bar and keep the body neutral, such as AnuPpuccin's **Sleek** style. Your callout's background, solid or gradient, moves to the title bar too. A transparent callout has no background at all.

![A custom callout and a theme callout in AnuPpuccin's Sleek layout](../../assets/user-guide/theme-layout.svg)

Changing the option in **Style Settings** updates open notes at once. See [Background styles](03-custom-color-palettes.md#background-styles).

## Callout Studio's own windows

Callout Studio's settings and windows look like the rest of Obsidian, in light and dark mode. With a community theme, they follow its button, text box and border colors.

![The callout editor with AnuPpuccin's dark controls](../../assets/user-guide/theme-editor.svg)

Switching themes or color schemes updates open windows at once.

<details>
<summary>How the dialogs and dropdowns behave</summary>

- The settings are a real Obsidian settings page, with the same boxes, sub-pages and search.
- Windows have a scrolling body with the buttons at the bottom. On a phone or tablet, the buttons stack, with the main action on top.
- Questions before deleting or replacing use Obsidian's own confirmation dialog. **Enter** says yes and **Escape** cancels.
- Dropdowns and searchable pickers are Obsidian's own, with a check mark beside the current choice. On a phone, menus rise from the bottom.

</details>

## Block format only

A type that exists only in your theme works as a block callout:

```md
> [!theme-callout]
> Content
```

It can't be a heading or inline callout. To have your design in all three formats, create a callout with a different ID.

Switching themes updates the list and the Quick Insert filter. Your notes don't change.

## Default fallback

A type that only your theme provides can't be the **Default fallback callout**. For a fallback that stays when you switch themes, use a built-in type, or a callout of yours with an ID the theme doesn't define.

## When your theme uses some of the IDs

A callout can have several IDs, such as `[!описание]`, `[!вид]` and `[!description]`. If your theme defines only some of them, **the callout stays yours**. You can still edit it.

- A **block** callout written with an ID your theme defines looks the way the theme draws it.
- Every other ID keeps your design.
- **Heading and inline** callouts keep your design under every ID.

The editor tells you which IDs your theme draws, in a note under **Callout IDs**. To get your design there too, write those blocks with another of your IDs.

<details>
<summary>Built-in callouts and their extra names</summary>

Obsidian's own extra names, such as `[!cite]` for Quote or `[!tldr]` for Abstract, don't count here.

A theme that restyles `[!quote]` takes the whole Quote callout, even if it never mentions `[!cite]`. Obsidian keeps drawing `[!cite]` as always. This stays true if you add an ID of your own to Quote: your ID uses your design.

The note in the editor also lists these extra names.

</details>

## Known theme conflicts

- **Brainhack:** in the editor, an inline callout with text (`[!type]{text}`) has no background tint. Its icon and text keep their color, and Reading view looks normal. The theme paints a background that covers the tint.

## If a callout moved after an update

Callout Studio now checks whether your theme really draws each callout it mentions. After updating, you may notice:

- **A callout moved to your own list.** Your theme names it but doesn't change it, or only with an option that is off. It now has your design, including changes you saved earlier. To hand it back, turn the option on in **Style Settings**.
- **A callout with several IDs stayed in your list.** See [When your theme uses some of the IDs](#when-your-theme-uses-some-of-the-ids).
- **A theme type written in capitals is gone.** Obsidian writes types in lower case, so a theme rule such as `[data-callout="I"]` never matched a note. Such notes now use the [fallback appearance](05-fallback-styles-and-discovery.md#choose-the-fallback-appearance).
- **A callout changed its look once.** The check runs at the first start after the update, or the first time you use a theme. Its answer is remembered on this device.
