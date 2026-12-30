/**
 * e2e/stories/settingsListsAndSearch.e2e.ts — every settings page opens, an
 * empty list says so, and a list's search shows what matches.
 *
 * Why it exists. Obsidian draws the settings, and changes how it does. In
 * December 2026 1.16 did: empty lists lost their mascot, and My callout types
 * said nothing when a search found nothing. Every test in tests/ stayed green,
 * because they draw the settings with a copy of an older Obsidian.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCalloutIn, addCallouts, ownCallout, removeCallouts } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { closeMenu } from "../support/menu";
import {
	inMainWindow,
	leavePage,
	type ListView,
	openPage,
	openRowMenu,
	openSettings,
	pageNames,
	pressSearchClear,
	pressSettingsResult,
	readList,
	readRowIcons,
	readRowValue,
	searchAllSettings,
	searchFor,
} from "../support/settingsScreen";
import { eventually, eventuallyEach, isOlderThan, readTexts, story, text } from "../support/story";

const MY_CALLOUTS = text("settings.myCalloutTypes");
const BUILT_IN = text("settings.builtInCallouts");

/**
 * Before 1.14 Obsidian does not read a list's `id`, so the empty list and the full one
 * are the same list to it. It keeps the search field as it was (missing, or there with
 * nothing to search) until the page is opened again.
 */
const keepsTheList = (): boolean => isOlderThan("1.14.0");

/** The pages that start as an empty list, and what each says. */
const EMPTY_LISTS = [
	{ page: MY_CALLOUTS, says: text("settings.noCalloutsNow") },
	{ page: text("settings.customPalettes"), says: text("settings.customPalettesEmpty") },
	{ page: text("commandBuilder.title"), says: text("commandBuilder.empty") },
];

/** A list with nothing in it: its line and the mascot, and no search field. */
function empty(says: string): ListView {
	return { shown: [], hidden: [], message: says, mascot: true, query: null };
}

/** A search that found `shown`. */
function found(query: string, shown: string[], hidden: string[] = []): ListView {
	return { shown, hidden, message: null, mascot: false, query };
}

/** A search that found nothing. */
function foundNothing(query: string, hidden: string[]): ListView {
	return { shown: [], hidden, message: text("calloutPicker.noMatches", { query }), mascot: true, query };
}

story("Settings: lists and their search", () => {
	it("opens every page", async () => {
		await closeWelcome();
		await openSettings();
		const pages = await pageNames();
		assert.ok(pages.includes(MY_CALLOUTS) && pages.includes(BUILT_IN), `the pages are ${pages.join(", ")}`);
		for (const page of pages) {
			await openPage(page);
			await leavePage();
		}
	});

	for (const { page, says } of EMPTY_LISTS) {
		it(`says so, with the mascot, while ${page} is empty`, async () => {
			await openPage(page);
			await eventually(readList, empty(says));
			await leavePage();
		});
	}

	it("says on the main page that there is none", async () => {
		assert.equal(await readRowValue(MY_CALLOUTS), text("recovery.details.value.none"));
	});

	it("becomes a list with a search field when the first callouts arrive in the open page", async () => {
		await openPage(MY_CALLOUTS);
		await eventually(readList, empty(text("settings.noCalloutsNow")));
		await inMainWindow(() => addCallouts(ownCallout("recite", "Recite", ["poem"]), ownCallout("lesson", "Lesson")));
		const both = found("", ["Lesson", "Recite"]);
		await eventually(readList, keepsTheList() ? { ...both, query: null } : both);
		await leavePage();
		assert.equal(await readRowValue(MY_CALLOUTS), text("settings.calloutCount", { count: "2" }));
		await openPage(MY_CALLOUTS);
		await eventually(readList, both);
	});

	it("draws a row once, however often the list is drawn", async () => {
		await inMainWindow(() => addCallouts(ownCallout("agenda", "Agenda")));
		await eventually(readList, found("", ["Agenda", "Lesson", "Recite"]));
		assert.deepEqual(await readRowIcons(), [1, 1, 1]);
		await openRowMenu("Recite");
		assert.equal(await $$(".menu").length, 1);
		await browser.keys("Escape");
		await $(".menu").waitForExist({ reverse: true });
	});

	it("shows only what matches, by name or by ID", async () => {
		await searchFor("POEM");
		await eventually(readList, found("POEM", ["Recite"], ["Agenda", "Lesson"]));
		await searchFor("rec");
		await eventually(readList, found("rec", ["Recite"], ["Agenda", "Lesson"]));
	});

	it("says when nothing matches", async () => {
		await searchFor("zzz");
		await eventually(readList, foundNothing("zzz", ["Agenda", "Lesson", "Recite"]));
	});

	it("still says so when the list is drawn again", async () => {
		await inMainWindow(() => addCallouts(ownCallout("memo", "Memo")));
		await eventually(readList, foundNothing("zzz", ["Agenda", "Lesson", "Memo", "Recite"]));
	});

	it("shows a match that arrives, and says nothing matches when it goes", async () => {
		await inMainWindow(() => addCallouts(ownCallout("zzz-top", "Zzz top")));
		await eventually(readList, found("zzz", ["Zzz top"], ["Agenda", "Lesson", "Memo", "Recite"]));
		await inMainWindow(() => removeCallouts("zzz-top"));
		await eventually(readList, foundNothing("zzz", ["Agenda", "Lesson", "Memo", "Recite"]));
	});

	it("shows everything again after ✕, and after the words are erased", async () => {
		await pressSearchClear();
		await eventually(readList, found("", ["Agenda", "Lesson", "Memo", "Recite"]));
		await searchFor("zzz");
		await eventually(readList, foundNothing("zzz", ["Agenda", "Lesson", "Memo", "Recite"]));
		await searchFor("");
		await eventually(readList, found("", ["Agenda", "Lesson", "Memo", "Recite"]));
	});

	it("forgets the search when the page is opened again", async () => {
		await searchFor("zzz");
		await leavePage();
		await openPage(MY_CALLOUTS);
		await eventually(readList, found("", ["Agenda", "Lesson", "Memo", "Recite"]));
	});

	it("is an empty list again when the last callout goes", async () => {
		await inMainWindow(() => removeCallouts("agenda", "lesson", "memo", "recite"));
		const none = empty(text("settings.noCalloutsNow"));
		await eventually(readList, keepsTheList() ? { ...none, query: "" } : none);
		await leavePage();
		await openPage(MY_CALLOUTS);
		await eventually(readList, none);
		await leavePage();
	});

	it("searches Built-in callouts, whose field is the plugin's own", async () => {
		await openPage(BUILT_IN);
		const { shown: all } = await readList();
		assert.ok(all.includes("Note") && all.length > 5, `the callouts are ${all.join(", ")}`);
		const others = all.filter((name) => name !== "Note");
		await searchFor("note");
		await eventually(readList, found("note", ["Note"], others));
		await searchFor("zzz");
		await eventually(readList, foundNothing("zzz", all));
		await pressSearchClear();
		await eventually(readList, found("", all));
	});

	it("is found by Obsidian's search over all the settings", async () => {
		await leavePage();
		await inMainWindow(() => addCallouts(ownCallout("recite", "Recite", ["poem"])));
		await searchAllSettings("poem");
		await pressSettingsResult("Recite");
		await eventually(readList, found("", ["Recite"]));
	});

	it("lets Obsidian's search find every setting by its name, and no built-in callout", async () => {
		await leavePage();
		const names = [
			text("iconLibraries.title"),
			text("settings.importTitle"),
			text("settings.borderRadius"),
			text("web.title"),
			text("settings.resetAll"),
		];
		await eventuallyEach(
			Object.fromEntries([...names.map((name) => [name, true]), ["Abstract", false]]) as Record<string, boolean>,
			async (name) => {
				await searchAllSettings(name);
				const results = ".setting-search-result-item, .setting-search-result-tab-label";
				// On a phone, Obsidian 1.16 puts each word that matches on a line of its own.
				return async () => (await readTexts(results)).some((row) => row.replaceAll("\n", " ").includes(name));
			},
		);
		await searchAllSettings("");
		await inMainWindow(openSettings);
	});

	it("leaves a menu open when the list behind it changes, and draws it anew after", async () => {
		await openPage(MY_CALLOUTS);
		await addCalloutIn(2000, ownCallout("later", "Later"));
		await openRowMenu("Recite");
		await browser.pause(3000);
		assert.ok(await $(".menu").isDisplayed());
		await closeMenu();
		await eventually(async () => (await readList()).shown.includes("Later"), true);
	});
});
