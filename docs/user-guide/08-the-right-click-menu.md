# The right-click menu

Right-click a callout in a note to see what you can do with it. The items depend on its format.

Every menu offers one action for the callout type:

- **Edit callout settings** for a saved type.
- **Create new callout** for an unknown one, with its ID already filled in.

## Where the menu works

It works in Live Preview, Source mode and Reading view, in pop-out windows, and in a canvas card while you edit it.

In a nested callout, the actions apply to the one you right-clicked.

- **Reading view** doesn't edit notes, so it leaves out folding changes, cut and delete. Switch to Live Preview or Source mode for those.
- **Embedded notes** have no menu, because the actions would change the note you are reading instead.
- **Touch screens:** a long press in Reading view selects text as usual.

## Heading callouts

The actions work on the whole section under the heading:

![The menu of a heading callout: cut, copy and delete the section](../../assets/user-guide/context-menu-heading.svg)

- Cut, copy or delete the section. **Cut** and **Delete** are not in Reading view.
- Create or edit the callout type.
- Open the Callout Studio settings.

The section ends at the next heading of the same or a higher level.

## Inline callouts

The menu is short:

![The menu of an inline callout: edit the callout and open the settings](../../assets/user-guide/context-menu-inline.svg)

## Block callouts

![The menu of a block callout: copy its Markdown and change its folding](../../assets/user-guide/context-menu.svg)

- **Copy the Markdown.** A nested callout copies only its own lines.
- **Change the folding:** open, closed or not collapsible. The menu lists the two states it is not in. Not in Reading view.
- Create or edit the callout type.
- Open the Callout Studio settings.

## Customize the menu

Open **Settings → Callout Studio**, then **Customize right-click menu** under **Editor**. Each format has its own list of actions. Changes are saved at once.

![The menu customization page, with each format's actions in a list](../../assets/user-guide/context-customization.svg)

- **Reorder:** drag the handle (≡). On a touch screen, press and hold first. With the keyboard, use **Alt+↑** or **Alt+↓**.
- **Hide:** click **✕**. The action moves to **Hidden from the … menu**.
- **Bring back:** click it in the hidden list. It returns at the end.
- **Reset:** click ↺ in the format's heading. Other formats stay as they are.

**Create or edit callout** is one action in this list. In a note it shows whichever of its two labels fits.

Obsidian's **Search settings…** finds this page by its name.
