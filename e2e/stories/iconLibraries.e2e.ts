/**
 * e2e/stories/iconLibraries.e2e.ts — the libraries that Pick an icon offers: their order,
 * the hidden ones, and the ones that were downloaded. A callout keeps its icon after its
 * library is deleted.
 *
 * Nothing is downloaded: the library's own file from this repository is put where a
 * download puts it, before Obsidian starts.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Key } from "webdriverio";
import { addCallouts, ownCallout } from "../support/callouts";
import { cancelCallout, pressEditCallout, saveCallout } from "../support/calloutEditor";
import { listConfigFolder, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import {
	chooseLibrary,
	confirmIcon,
	openIconPicker,
	pressIcon,
	readIcons,
	readLibraries,
	searchIcons,
} from "../support/iconPicker";
import { openNote, showNote } from "../support/notes";
import { noticeSays } from "../support/notices";
import { answerQuestion } from "../support/questions";
import { closeSettings, inMainWindow, leavePage, openPage, openSettings, readBox } from "../support/settingsScreen";
import { eventually, isPhone, press, readTexts, story, text } from "../support/story";

const PACKS = "plugins/callout-studio/icon-packs";
const NOTE = "Library.md";
const AVAILABLE = text("iconPicker.librariesAvailable");
const TO_DOWNLOAD = text("iconPicker.librariesToDownload");
const HIDDEN = text("iconLibraries.librariesHidden");
const name = (library: string): string => text(`iconPicker.${library}`);

const pressLibrary = (action: "hide" | "show" | "delete", library: string): Promise<void> =>
	press($(`aria/${text(`iconLibraries.${action}`, { name: name(library) })}`));

/** The lines of the drawing on the callout in the note; none while it has no drawing. */
const readDrawing = (): Promise<string> =>
	inMainWindow(() =>
		browser.execute(
			() =>
				document
					.querySelector(".markdown-reading-view .cs-inline-callout .cs-callout-icon svg path")
					?.getAttribute("d") ?? "",
		),
	);

const openLibraries = (): Promise<void> => openPage(text("iconLibraries.title"));

/** Drag the library at `from` by its handle to the place of the one at `to`, and `past` it. */
async function dragLibrary(from: number, to: number, past = 0): Promise<void> {
	await $(".cs-icon-library-available").scrollIntoView({ block: "center" });
	const handles = await browser.execute(() =>
		Array.from(document.querySelectorAll(".cs-icon-library-available .cs-drag-handle")).map((handle) => {
			const { left, top, width, height } = handle.getBoundingClientRect();
			return { x: Math.round(left + width / 2), y: Math.round(top + height / 2) };
		}),
	);
	const [start, end] = [handles[from]!, handles[to]!];
	const bottom = await browser.execute(() => innerHeight - 5);
	await browser
		.action("pointer", { parameters: { pointerType: (await isPhone()) ? "touch" : "mouse" } })
		.move(start)
		.down()
		.move({ x: end.x, y: Math.min(end.y + past, bottom), duration: 200 })
		.pause(50)
		.up()
		.perform();
}

/** What the field of libraries in Pick an icon offers for Recipe. */
async function readOffered(): Promise<string[]> {
	await openPage(text("settings.myCalloutTypes"));
	await pressEditCallout("Recipe");
	await openIconPicker();
	const offered = await readLibraries();
	await browser.keys(Key.Escape);
	await browser.keys(Key.Escape);
	await $(".callout-studio-icon-picker").waitForExist({ reverse: true });
	await cancelCallout();
	await leavePage();
	return offered;
}

story("Icon libraries", () => {
	let drawing: string;

	it("offers a library whose file is there, and not one whose file is damaged", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe"));
		await openNote(NOTE, "[!recipe]{pill}", "reading");
		const pack = (id: string): Promise<string> =>
			readFile(new URL(`../../packs/${id}.json`, import.meta.url), "utf8");
		await writeConfigFile(`${PACKS}/octicons.json`, await pack("octicons"));
		await writeConfigFile(`${PACKS}/rpg-awesome.json`, (await pack("rpg-awesome")).slice(0, 5000));
		await browser.reloadObsidian();
		await showNote(NOTE, "reading");
		await openSettings();
		await openLibraries();
		await eventually(() => readBox(AVAILABLE), ["lucide", "material", "emoji", "octicons", "custom"].map(name));
		assert.ok((await readBox(TO_DOWNLOAD)).includes(name("rpgAwesome")));
		await leavePage();
	});

	it("draws an icon of a downloaded library", async () => {
		await openPage(text("settings.myCalloutTypes"));
		await pressEditCallout("Recipe");
		await openIconPicker();
		await chooseLibrary(name("octicons"));
		await searchIcons("beaker");
		await eventually(async () => (await readIcons())[0], "beaker");
		await pressIcon("beaker");
		await confirmIcon();
		await saveCallout();
		await leavePage();
		await eventually(async () => (await readDrawing()) !== "", true);
		drawing = await readDrawing();
	});

	it("takes a hidden library out of the picker, and brings it back", async () => {
		await openLibraries();
		await pressLibrary("hide", "material");
		await eventually(() => readBox(HIDDEN), [name("material")]);
		await leavePage();
		assert.equal((await readOffered()).includes(name("material")), false);
		await openLibraries();
		await pressLibrary("show", "material");
		await eventually(() => readBox(HIDDEN), []);
		await leavePage();
		assert.equal((await readOffered()).includes(name("material")), true);
	});

	it("puts the libraries in the order that was chosen with the keyboard, and back", async () => {
		await openLibraries();
		await browser.execute(() =>
			document.querySelector<HTMLElement>(".cs-icon-library-available .cs-drag-handle")!.focus(),
		);
		await browser.keys(Key.ArrowDown);
		await eventually(async () => (await readBox(AVAILABLE)).slice(0, 2), ["material", "lucide"].map(name));
		await leavePage();
		assert.deepEqual(
			(await readOffered()).filter((library) => ["material", "lucide"].map(name).includes(library)),
			[name("material"), name("lucide")],
		);
	});

	it("puts them in another order when one is dragged, with the mouse or a finger", async () => {
		await openLibraries();
		const before = await readBox(AVAILABLE);
		await dragLibrary(2, 0, -20);
		const [first = "", second = "", third = "", ...rest] = before;
		await eventually(() => readBox(AVAILABLE), [third, first, second, ...rest]);
		// To the end of the list, and past it.
		await dragLibrary(0, before.length - 1, 100);
		await eventually(() => readBox(AVAILABLE), [first, second, ...rest, third]);
		// Let go where it was.
		await dragLibrary(1, 1);
		assert.deepEqual(await readBox(AVAILABLE), [first, second, ...rest, third]);
		assert.equal(await $("body.is-grabbing").isExisting(), false);
		await leavePage();
		assert.deepEqual((await readOffered()).slice(1), [first, second, ...rest, third]);
	});

	it("keeps at least one library", async () => {
		await openLibraries();
		for (const library of ["material", "lucide", "emoji", "octicons"]) {
			if (library !== "octicons") await pressLibrary("hide", library);
		}
		await pressLibrary("hide", "custom");
		await eventually(() => readBox(AVAILABLE), [name("octicons")]);
	});

	it("names the callouts that use a library before it is deleted, and they keep their icons", async () => {
		await pressLibrary("show", "lucide");
		await pressLibrary("delete", "octicons");
		await eventually(() => readTexts(".cs-icon-library-users li"), ["Recipe"]);
		await answerQuestion(text("confirm.cancel"));
		assert.equal((await listConfigFolder(PACKS)).includes("octicons.json"), true);
		await pressLibrary("delete", "octicons");
		await answerQuestion(text("confirm.ok"));
		await eventually(async () => (await listConfigFolder(PACKS)).includes("octicons.json"), false);
		assert.ok((await readBox(TO_DOWNLOAD)).includes(name("octicons")));
		await pressLibrary("hide", "lucide");
		await noticeSays(text("iconLibraries.keepOne"));
	});

	it("goes back to the libraries the plugin came with", async () => {
		await press($(`aria/${text("iconLibraries.reset")}`));
		await eventually(() => readBox(AVAILABLE), ["lucide", "material", "emoji", "custom"].map(name));
		await eventually(() => readBox(HIDDEN), []);
		await leavePage();
	});

	it("still draws the icon after Obsidian starts again without its library", async () => {
		await closeSettings();
		await browser.reloadObsidian();
		await showNote(NOTE, "reading");
		await openSettings();
		await eventually(readDrawing, drawing);
		assert.equal((await readOffered())[0], name("octicons"));
	});
});
