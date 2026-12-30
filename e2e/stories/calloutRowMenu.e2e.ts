/**
 * e2e/stories/calloutRowMenu.e2e.ts — the menu of a callout's row in the settings: what it
 * offers for which callout, how it opens and closes, and the actions that no other story
 * takes: Duplicate, Use default fallback style, and deleting the callout that unknown
 * ones are drawn as.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, changeCallout, ownCallout, removeCallouts } from "../support/callouts";
import { readSavedCallouts } from "../support/dataFile";
import { closeWelcome } from "../support/firstLaunch";
import { chooseByTyping } from "../support/listField";
import { closeMenu } from "../support/menu";
import { openNote, readCallouts } from "../support/notes";
import { noticeIsShown, noticeSays, undoFromNotice, dismissNotices } from "../support/notices";
import { answerQuestion } from "../support/questions";
import {
	chooseFromRowMenu,
	inMainWindow,
	leavePage,
	openPage,
	openRowMenu,
	openSettings,
	rowCalled,
} from "../support/settingsScreen";
import { eventually, isPhone, press, readTexts, story, text } from "../support/story";

const NOTE = "> [!recipe] Soup\n\n> [!nobody] Unknown\n\n> [!tip] Tip\n\n[!recipe]{again}\n";

const FIND = text("usage.menu");
const REPLACE = text("settings.replaceAction");
const CONVERT = text("settings.convertUsesAction");
const DUPLICATE = text("settings.duplicateAction");
const FALLBACK = text("settings.makeFallbackAction");
const RESET = text("settings.resetAction");
const DELETE = text("settings.deleteAction");

/** The open menu in its groups, one line for each; an item that is off is in brackets. */
const readGroups = (): Promise<string[]> =>
	browser.execute(() => {
		const groups = [[] as string[]];
		for (const item of document.querySelectorAll(".menu .menu-item, .menu .menu-separator")) {
			if (item.hasClass("menu-separator")) groups.push([]);
			else {
				const title = item.querySelector(".menu-item-title")!.textContent!.replace(/\s+/g, " ").trim();
				groups.at(-1)!.push(item.hasClass("is-disabled") ? `(${title})` : title);
			}
		}
		return groups.filter((group) => group.length > 0).map((group) => group.join(", "));
	});

/** Open the menu of a row, compare its groups, and close it. */
async function rowOffers(name: string, groups: string[]): Promise<void> {
	await openRowMenu(name);
	await eventually(readGroups, groups);
	await closeMenu();
}

const readRows = (): Promise<string[]> => readTexts(".setting-page .cs-row-name");
const menuIsOpen = (): Promise<boolean> => $(".menu").isExisting();

/** The colour that the note's callouts of this type have. */
const readColors = (id: string): Promise<string[]> =>
	inMainWindow(async () => [...new Set((await readCallouts(id)).map((look) => look.accent))]);

/** Enough rows for the page to scroll. */
const FILLERS = Array.from({ length: 30 }, (_, n) => ownCallout(`filler ${n}`, `Filler ${n}`));

story("The menu of a callout's row", () => {
	it("offers what can be done with the callout, in groups", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe"), { ...ownCallout("unused", "Unused"), colorLight: "#aa0000" });
		await openNote("Dinner.md", NOTE, "reading");
		await openSettings();
		await openPage(text("settings.myCalloutTypes"));
		await rowOffers("Recipe", [`${FIND} 2`, `${REPLACE}, ${CONVERT}`, `${DUPLICATE}, ${FALLBACK}`, DELETE]);
		await rowOffers("Unused", [`(${FIND} 0)`, `${DUPLICATE}, ${FALLBACK}`, DELETE]);
	});

	it("closes on a second press, on Esc without closing the settings, and when the page scrolls", async () => {
		if (await isPhone()) return;
		const button = $(`aria/${text("settings.moreRowActionsAria", { name: "Recipe" })}`);
		await press(button);
		await eventually(menuIsOpen, true);
		await button.click();
		await eventually(menuIsOpen, false);
		await press(button);
		await eventually(menuIsOpen, true);
		await browser.keys(Key.Escape);
		await eventually(menuIsOpen, false);
		assert.deepEqual(await readRows(), ["Recipe", "Unused"]);

		await inMainWindow(() => addCallouts(...FILLERS));
		await press(button);
		await eventually(menuIsOpen, true);
		const { x, y } = await $(rowCalled("Recipe").replace(".//", "//")).getLocation();
		await browser
			.action("wheel")
			.scroll({ x: Math.round(x) + 5, y: Math.round(y) + 5, deltaY: 120, duration: 100 })
			.perform();
		await eventually(menuIsOpen, false);
		await inMainWindow(() => removeCallouts(...FILLERS.map(({ id }) => id)));
	});

	it("follows the notes: a callout that comes into use is counted the next time", async () => {
		await inMainWindow(() => obsidianPage.write("Lunch.md", "> [!unused] Now it is\n"));
		await rowOffers("Unused", [`${FIND} 1`, `${REPLACE}, ${CONVERT}`, `${DUPLICATE}, ${FALLBACK}`, DELETE]);
		await inMainWindow(() => obsidianPage.write("Lunch.md", "Not any more\n"));
	});

	it("duplicates a callout, with its look and IDs of its own", async () => {
		await chooseFromRowMenu("Unused", DUPLICATE);
		await eventually(async () => (await readRows()).length, 3);
		const [original, copy] = (await inMainWindow(readSavedCallouts)).filter((row) => row.id !== "recipe");
		assert.notEqual(copy!.id, original!.id);
		assert.notEqual(copy!.displayName, original!.displayName);
		assert.deepEqual({ ...copy, id: "", displayName: "" }, { ...original, id: "", displayName: "" });
		await chooseFromRowMenu(copy!.displayName, DELETE);
		await eventually(readRows, ["Recipe", "Unused"]);
		await noticeSays(text("notice.calloutDeleted", { name: copy!.displayName }));
	});

	it("draws a callout as the fallback, and Undo gives it its own look back", async () => {
		const before = await inMainWindow(readSavedCallouts);
		const own = await readColors("recipe");
		await chooseFromRowMenu("Recipe", FALLBACK);
		const says = text("notice.fallbackStyleApplied", { name: "Recipe" });
		await noticeIsShown(says);
		await eventually(() => readColors("recipe"), await readColors("nobody"));
		if (await isPhone()) await undoFromNotice(says);
		else {
			await browser.execute((undo: HTMLElement) => undo.focus(), await $(".notice .notice-cta"));
			await browser.keys(Key.Enter);
			await dismissNotices();
		}
		await eventually(() => readColors("recipe"), own);
		await eventually(() => inMainWindow(readSavedCallouts), before);
	});

	it("draws unknown callouts as the callout that the settings name", async () => {
		await leavePage();
		await chooseByTyping($(rowCalled(text("settings.fallbackCallout"))), "Recipe");
		await eventually(async () => (await readColors("nobody")).join() === (await readColors("recipe")).join(), true);
		await openPage(text("settings.myCalloutTypes"));
		await eventually(
			() => readTexts(".setting-page .cs-fallback-tag"),
			[text("settings.fallbackTag").toUpperCase()],
		);
		await rowOffers("Recipe", [`${FIND} 2`, `${REPLACE}, ${CONVERT}`, DUPLICATE, DELETE]);
		await inMainWindow(() => changeCallout("recipe", { colorLight: "#aa00aa", colorDark: "#aa00aa" }));
		await eventually(() => readColors("nobody"), await readColors("recipe"));
	});

	it("asks before that callout is deleted, and Undo makes it the fallback again", async () => {
		const own = await readColors("recipe");
		await chooseFromRowMenu("Recipe", DELETE);
		await answerQuestion(text("confirm.cancel"));
		assert.deepEqual(await readRows(), ["Recipe", "Unused"]);
		await chooseFromRowMenu("Recipe", DELETE);
		await answerQuestion(text("confirm.ok"));
		await eventually(readRows, ["Unused"]);
		await eventually(async () => (await readColors("nobody")).join() === own.join(), false);
		await undoFromNotice(text("notice.calloutDeleted", { name: "Recipe" }));
		await eventually(readRows, ["Recipe", "Unused"]);
		await eventually(() => readColors("nobody"), own);
	});

	it("offers Reset only for one of Obsidian's own that was changed, and never Delete", async () => {
		await leavePage();
		await openPage(text("settings.builtInCallouts"));
		await rowOffers("Tip", [`${FIND} 1`, `${REPLACE}, ${CONVERT}`]);
		await inMainWindow(() => changeCallout("tip", { colorLight: "#123456", customized: true }));
		await rowOffers("Tip", [`${FIND} 1`, `${REPLACE}, ${CONVERT}`, RESET]);
		await rowOffers("Bug", [`(${FIND} 0)`]);
	});
});
