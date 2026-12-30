/**
 * e2e/stories/settingsMainPage.e2e.ts — the page the settings open on: its boxes, the
 * list that a callout is chosen from, the offers at the top, and the foot of the page.
 *
 * What the pages behind its rows do is in stories of their own.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Key } from "webdriverio";
import { addCalloutIn, addCallouts, ownCallout, removeCallouts } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { installPlugin } from "../support/otherPlugins";
import { inE2e } from "../support/stagePlugin";
import { openNote, readCallouts } from "../support/notes";
import { closeSettings, inMainWindow, leavePage, openPage, openSettings, pageNames } from "../support/settingsScreen";
import { eventually, isPhone, press, readTexts, settled, story, text } from "../support/story";
import { cancelCallout, readName, saveCallout } from "../support/calloutEditor";
import { chooseByTyping } from "../support/listField";

/** Under each heading, its rows. The first box has no heading, and the last is the foot. */
const BOXES = {
	"": ["settings.myCalloutTypes", "settings.builtInCallouts", "settings.fallbackCallout"],
	"settings.colorsAndIcons": ["settings.customPalettes", "iconLibraries.title"],
	"settings.calloutStyle": [
		"settings.calloutTypeHeading",
		"settings.calloutTypeInline",
		"settings.calloutTypeRegular",
	],
	"settings.editorBox": ["settings.autocompleteAndMetadata", "menuCustomize.title", "commandBuilder.title"],
	"settings.websiteBox": ["web.title"],
	"settings.importExport": ["settings.importTitle", "settings.exportTitle"],
	"settings.maintenance": ["settings.versionHistory", "portable.title", "settings.resetAll"],
};

/** The boxes on screen: a heading, and the names of its rows. */
const readBoxes = (): Promise<{ heading: string; rows: string[] }[]> =>
	browser.execute(() => {
		const words = (host: Element, selector: string): string =>
			host.querySelector<HTMLElement>(selector)?.innerText.trim() ?? "";
		return Array.from(document.querySelectorAll<HTMLElement>(".cs-settings-tab .setting-group"))
			.filter((group) => group.offsetParent !== null)
			.map((group) => ({
				heading: words(group, ":scope > .setting-item-heading .setting-item-name"),
				rows: Array.from(group.querySelectorAll<HTMLElement>(".setting-items .setting-item"))
					.filter((row) => row.offsetParent !== null)
					.map((row) => words(row, ".setting-item-name")),
			}));
	});

/** The ↺ that can be seen. The others keep their room, and are out of sight. */
const readResets = (): Promise<string[]> =>
	browser.execute((reset) => {
		const buttons = Array.from(document.querySelectorAll<HTMLElement>(`[aria-label^="${reset}"]`));
		return buttons
			.filter((button) => button.offsetParent !== null && getComputedStyle(button).visibility === "visible")
			.map((button) => button.getAttribute("aria-label")!);
	}, text("settings.resetAction"));

const PICKER = ".cs-settings-tab .cs-combobox";
const readPicked = (): Promise<string> => $(`${PICKER} .cs-dropdown-field-label`).getText();
/** What the open list offers, without the IDs under each name; none while it is closed. */
const readChoices = async (): Promise<string[]> =>
	(await readTexts(`${PICKER} [role=option]`)).map((choice) => choice.split("\n")[0]!).filter(Boolean);
/** The choice that the arrow keys are at. */
const readActive = async (): Promise<string> =>
	(await readTexts(`${PICKER} [role=option].is-active`)).map((choice) => choice.split("\n")[0]!).join();

const FOOT = ".cs-footer-tiles";
const OFFER = ".cs-competitor-import-banner";
/** The icon of the open note's unknown callout, which is that of the callout it is drawn as. */
const readUnknown = async (): Promise<string> => (await readCallouts("nobody"))[0]?.icon ?? "";

story("The main page of the settings", () => {
	before(async () => {
		await closeWelcome();
		await openNote("Unknown.md", "> [!nobody] Hello", "reading");
	});

	it("has a row for everything, in boxes", async () => {
		await openSettings();
		const expected = Object.entries(BOXES).map(([heading, rows]) => ({
			heading: heading && text(heading),
			rows: rows.map((row) => text(row)),
		}));
		await eventually(async () => (await readBoxes()).slice(0, -1), expected);
	});

	it("shows no ↺ while everything is as it came", async () => {
		assert.deepEqual(await readResets(), []);
		for (const page of await pageNames()) {
			await openPage(page);
			assert.deepEqual(await readResets(), [], page);
			await leavePage();
		}
	});

	it("chooses the callout for the unknown ones with the keyboard", async () => {
		await browser.execute((field: HTMLElement) => field.focus(), await $(`${PICKER} .cs-dropdown-field`));
		await browser.keys(Key.ArrowDown);
		await eventually(readActive, "Note");
		await browser.keys([Key.ArrowDown]);
		await eventually(readActive, "Question");
		// Esc closes the list alone, and nothing is chosen.
		await browser.keys(Key.Escape);
		await eventually(readChoices, []);
		assert.equal(await readPicked(), "Note");
		// A letter on the closed field starts a search.
		await browser.keys([..."warn"]);
		await eventually(readChoices, ["Warning", text("autocomplete.createNew", { name: "warn" })]);
		await browser.keys([Key.Enter]);
		await eventually(readPicked, "Warning");
		await eventually(readResets, [`${text("settings.resetAction")}: ${text("settings.fallbackCallout")}`]);
		await inMainWindow(() => eventually(readUnknown, "lucide-alert-triangle"));
	});

	it("keeps to the keyboard while the mouse rests where the list opens", async () => {
		if (await isPhone()) return;
		await browser.keys([..."a"]);
		await settled(readChoices);
		const second = () => $$(`${PICKER} [role=option]`)[1]!;
		await second().moveTo();
		await browser.keys([Key.Escape, ..."warn"]);
		await eventually(readChoices, ["Warning", text("autocomplete.createNew", { name: "warn" })]);
		// The second row is under the mouse now, and the mouse did not move.
		await browser.pause(300);
		assert.equal(await readActive(), "Warning");
		let xOffset = 0;
		await eventually(
			async () => {
				await second().moveTo({ xOffset: (xOffset = 5 - xOffset) });
				return readActive();
			},
			text("autocomplete.createNew", { name: "warn" }),
		);
		await browser.keys(Key.Escape);
	});

	it("goes back to Note with ↺", async () => {
		await press($(`aria/${text("settings.resetAction")}: ${text("settings.fallbackCallout")}`));
		await eventually(readPicked, "Note");
		await eventually(readResets, []);
		await inMainWindow(() => eventually(readUnknown, "lucide-pencil"));
	});

	it("makes a new callout from what was looked for, and chooses it", async () => {
		await chooseByTyping($(PICKER), "Zebra", text("autocomplete.createNew", { name: "Zebra" }));
		assert.equal(await readName(), "Zebra");
		await cancelCallout();
		assert.equal(await readPicked(), "Note");
		await chooseByTyping($(PICKER), "Zebra", text("autocomplete.createNew", { name: "Zebra" }));
		await saveCallout();
		await eventually(readPicked, "Zebra");
		await inMainWindow(() => removeCallouts("zebra"));
		await eventually(readPicked, "Note");
	});

	it("leaves the list open while a callout arrives from elsewhere", async () => {
		await addCalloutIn(1500, ownCallout("arrives", "Arrives"));
		await press($(`${PICKER} .cs-dropdown-field`));
		await browser.pause(2500);
		assert.ok((await readChoices()).includes("Note"));
		await browser.keys(Key.Escape);
		await press($(`${PICKER} .cs-dropdown-field`));
		const offered = (): Promise<string[]> => readTexts(`${PICKER} [role=option]`);
		await eventually(async () => (await offered()).some((choice) => choice.includes("Arrives")), true);
		await browser.keys(Key.Escape);
		await eventually(readChoices, []);
	});

	it("opens a long list inside the window, however small that is", async () => {
		await addCallouts(...Array.from({ length: 40 }, (_, i) => ownCallout(`own ${i}`, `Own ${i}`)));
		for (const block of ["start", "center", "end"] as const) {
			const field = $(`${PICKER} .cs-dropdown-field`);
			await field.scrollIntoView({ block });
			await field.click();
			await settled(readChoices);
			const list = await browser.execute((selector) => {
				const { top, bottom, left, right } = document.querySelector(selector)!.getBoundingClientRect();
				const fits = top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
				return { fits, height: bottom - top, box: [top, bottom, left, right, innerHeight, innerWidth] };
			}, `${PICKER} .cs-combobox-popup`);
			assert.ok(list.fits && list.height > 100, `at the ${block}: ${JSON.stringify(list)}`);
			await field.click();
			await eventually(readChoices, []);
		}
	});

	it("offers to import from a plugin that is there, and leads to where that is", async () => {
		await closeSettings();
		await installPlugin(
			"obsidian-admonition",
			"Admonition",
			"module.exports = class extends require('obsidian').Plugin {};",
		);
		await openSettings();
		await eventually(
			() => readTexts(`${OFFER}-message`),
			[text("importBanner.message", { plugins: "Admonition" })],
		);
		await press($(`${OFFER}-action`));
		await eventually(() => readTexts(".is-flashing .setting-item-name"), [text("settings.importTitle")]);
		await press($(`${OFFER}-dismiss`));
		await $(OFFER).waitForExist({ reverse: true });
	});

	it("offers to publish, once, in a vault that looks published", async () => {
		await closeSettings();
		await browser.executeObsidian(({ app }) => app.vault.adapter.write("quartz.config.ts", ""));
		await openSettings();
		if (await isPhone()) {
			// A site is set up on a computer.
			await settled(() => readTexts(`${FOOT} > *`));
			assert.equal(await $(OFFER).isExisting(), false);
			return;
		}
		const service = text("web.serviceQuartz");
		await eventually(() => readTexts(`${OFFER}-message`), [text("webOffer.message", { services: service })]);
		await press($(`${OFFER}-action`));
		await eventually(() => readTexts(".is-flashing .setting-item-name"), [text("web.title")]);
		await press($(`${OFFER}-dismiss`));
		await $(OFFER).waitForExist({ reverse: true });
		await closeSettings();
		await openSettings();
		await settled(() => readTexts(`${FOOT} > *`));
		assert.equal(await $(OFFER).isExisting(), false);
	});

	it("ends with the language, links to the project, its license and its version", async () => {
		const { version } = JSON.parse(readFileSync(inE2e("../manifest.json"), "utf8")) as { version: string };
		assert.deepEqual(await readTexts(`${FOOT} > *`), [
			"English",
			text("footer.openIssue"),
			text("footer.sourceCode"),
			text("license.title"),
			`v${version}`,
		]);
		for (const link of await $$(`${FOOT} a`)) {
			assert.match((await link.getAttribute("href")) ?? "", /^https:\/\/github\.com\/Callout-Studio\/obsidian/);
		}
		await press($(FOOT).$(`button*=${text("license.title")}`));
		const libraries = await settled(() => readTexts(".modal .setting-item-name"));
		assert.ok(
			libraries.some((name) => name.includes("Tabler")),
			libraries.join(),
		);
	});
});
