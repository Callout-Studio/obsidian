/**
 * e2e/stories/iconPicker.e2e.ts — the window Pick an icon itself: its keyboard, its
 * filters, the search over every library, and Icon libraries opened from inside it.
 *
 * What an icon looks like on a callout is in icons.e2e.ts, and what Icon libraries does
 * from the settings in iconLibraries.e2e.ts.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { addCallouts, ownCallout } from "../support/callouts";
import { pressEditCallout } from "../support/calloutEditor";
import { closeWelcome } from "../support/firstLaunch";
import { chooseLibrary, openIconPicker, readIcons, readLibraries, searchIcons, pressIcon } from "../support/iconPicker";
import { pressMenuItem } from "../support/menu";
import { openPage, openSettings } from "../support/settingsScreen";
import { eventually, isPhone, press, readTexts, story, text } from "../support/story";

const PICKER = ".callout-studio-icon-picker";
const LIBRARY = `${PICKER} .icon-picker-source-dropdown .cs-dropdown-field`;
const ALL = text("iconPicker.allSources");
const name = (library: string): string => text(`iconPicker.${library}`);

/** What the keyboard is at. */
const readFocus = (): Promise<string> =>
	browser.execute(() => {
		const { activeElement: at } = document;
		return at?.getAttribute("aria-label") ?? at?.className ?? "";
	});
/** What stands beside Cancel and Confirm: the icon that is chosen. */
const readChosen = (): Promise<string> => $(`${PICKER} .icon-picker-preview`).getText();
const emoji = (icon: string): string => `${name("emoji")}: ${icon}`;
const readLibrary = (): Promise<string> => $(`${LIBRARY} .cs-dropdown-field-label`).getText();
/** The libraries that the icons on the screen are grouped by, from the top. */
const readGroups = (): Promise<string[]> => readTexts(`${PICKER} .icon-picker-group-text`);

/** Hide a library in Icon libraries, opened from the picker, and come back. */
async function hideFromPicker(library: string): Promise<void> {
	await press($(PICKER).$(`button=${text("iconPicker.manageLibraries")}`));
	await press($(`aria/${text("iconLibraries.hide", { name: name(library) })}`));
	await browser.keys(Key.Escape);
	await eventually(async () => $$(".modal .cs-icon-library-available").length, 0);
}

story("Pick an icon", () => {
	it("opens at the icon of the callout, in its library", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe"));
		await openSettings();
		await openPage(text("settings.myCalloutTypes"));
		await pressEditCallout("Recipe");
		await openIconPicker();
		await eventually(readLibrary, name("emoji"));
		await eventually(readChosen, emoji("pushpin"));
		assert.ok(
			await $$(`${PICKER} .icon-picker-cell[aria-label="pushpin"]`)[0]!.isDisplayed({ withinViewport: true }),
		);
		// A keyboard on the screen would cover half of the icons.
		await eventually(async () => (await readFocus()).includes("search-input"), !(await isPhone()));
	});

	it("goes from icon to icon with the arrow keys", async () => {
		await searchIcons("cat");
		const [first, second] = await readIcons(2);
		await browser.keys(Key.Tab);
		await browser.keys(Key.Tab);
		await eventually(readFocus, first!);
		await browser.keys(Key.ArrowRight);
		await eventually(readFocus, second!);
		await browser.keys(Key.Enter);
		await eventually(readChosen, emoji(second!));
	});

	it("chooses a library with the keyboard, and Esc closes only the list", async () => {
		const isOpen = async (): Promise<string | null> => $(LIBRARY).getAttribute("aria-expanded");
		await browser.execute((field: HTMLElement) => field.focus(), await $(LIBRARY));
		await browser.keys(Key.ArrowDown);
		await eventually(isOpen, "true");
		await browser.keys(Key.Escape);
		await eventually(isOpen, "false");
		assert.ok(await $(PICKER).isDisplayed());
		await browser.keys([Key.ArrowDown, Key.Home, Key.Enter]);
		await eventually(readLibrary, ALL);
	});

	it("goes to a library by its first letter", async () => {
		const typeInField = async (letter: string, library: string): Promise<void> => {
			// On a computer the search takes the keyboard once the icons are there.
			await eventually(async () => (await readFocus()).includes("search-input"), !(await isPhone()));
			await browser.execute((field: HTMLElement) => field.focus(), await $(LIBRARY));
			await browser.keys(letter);
			await browser.keys(Key.Enter);
			await eventually(readLibrary, library);
		};
		await typeInField("m", name("material"));
		await typeInField("a", ALL);
	});

	it("searches every library at once, in their order, and folds one away", async () => {
		await searchIcons("star");
		await eventually(readGroups, ["lucide", "material", "emoji"].map(name));
		const isShown = async (): Promise<boolean> => $$(`${PICKER} .icon-picker-cell`)[0]!.isDisplayed();
		assert.ok(await isShown());
		await press($$(`${PICKER} .icon-picker-group-header`)[0]!);
		await eventually(isShown, false);
		await eventually(readGroups, ["lucide", "material", "emoji"].map(name));
	});

	it("folds a library back out with the keyboard, and shows more icons when asked", async () => {
		await browser.execute(
			(header: HTMLElement) => header.focus(),
			await $$(`${PICKER} .icon-picker-group-header`)[0]!,
		);
		await browser.keys(Key.Enter);
		await eventually(async () => $$(`${PICKER} .icon-picker-cell`)[0]!.isDisplayed(), true);
		await searchIcons("a");
		const cells = async (): Promise<number> => $$(`${PICKER} .icon-picker-cell`).length;
		const more = $$(`${PICKER} .icon-picker-load-more button`)[0]!;
		await more.waitForExist();
		const before = await cells();
		await press(more);
		await eventually(async () => (await cells()) > before, true);
	});

	it("narrows Material down by what is on the icons", async () => {
		await chooseLibrary(name("material"));
		const category = async (which: string): Promise<void> => {
			await press($(`${PICKER} .icon-picker-category-picker`));
			await pressMenuItem(which);
		};
		const found = async (): Promise<boolean> => (await readIcons(1)).length > 0;
		await searchIcons("microwave");
		await eventually(found, true);
		// The words and the category together.
		await category(text("iconPicker.cat.Transit"));
		await eventually(found, false);
		await searchIcons("train");
		await eventually(found, true);
		await category(text("iconPicker.allCategories"));
		await searchIcons("microwave");
		await eventually(found, true);
	});

	it("hides a library without losing the icon of the callout, or the place", async () => {
		await chooseLibrary(name("lucide"));
		await searchIcons("anchor");
		await hideFromPicker("emoji");
		assert.equal(await readLibrary(), name("lucide"));
		await eventually(async () => (await readIcons())[0], "lucide-anchor");
		// The way back to the icon it has: its own library, set apart on top.
		assert.deepEqual((await readLibraries())[0], name("emoji"));
		await browser.keys(Key.Escape);
	});

	it("goes to all of them when the library that is open is hidden", async () => {
		await hideFromPicker("lucide");
		await eventually(readLibrary, ALL);
		await searchIcons("star");
		await eventually(readGroups, [name("material")]);
	});

	it("leaves the icon as it was after Cancel", async () => {
		await searchIcons("pets");
		await pressIcon("pets — " + name("material"));
		await press($(PICKER).$(`button=${text("iconPicker.cancel")}`));
		await $(PICKER).waitForExist({ reverse: true });
		await openIconPicker();
		await eventually(readChosen, emoji("pushpin"));
	});
});
