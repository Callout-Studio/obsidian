/**
 * e2e/stories/icons.e2e.ts — a callout's icon: one from a library, an emoji, a picture
 * of the user's own, or none. Each is drawn in the three forms of a callout in a note.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { addCallouts, ownCallout } from "../support/callouts";
import { pressEditCallout, saveCallout } from "../support/calloutEditor";
import { DATA_FILE, dropFile, pickFile, readConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import {
	chooseLibrary,
	confirmIcon,
	openIconPicker,
	pressIcon,
	readIconMessage,
	readIcons,
	searchIcons,
} from "../support/iconPicker";
import { setInternet } from "../support/internet";
import { pressMenuItem } from "../support/menu";
import { openNote } from "../support/notes";
import { noticeSays } from "../support/notices";
import { answerQuestion } from "../support/questions";
import { inMainWindow, openPage, openSettings } from "../support/settingsScreen";
import { eventually, press, readTexts, story, text } from "../support/story";

const PICKER = ".callout-studio-icon-picker";
const LUCIDE = text("iconPicker.lucide");
const CUSTOM = text("iconPicker.custom");

/**
 * What the icon of each callout in the note is: a Lucide name, an emoji, or a drawing.
 * On a block callout, Obsidian draws a Lucide icon itself and the plugin's stylesheet
 * draws every other over it.
 */
const readDrawnIcons = (): Promise<string[]> =>
	inMainWindow(() =>
		browser.execute(() =>
			Array.from(
				document.querySelectorAll(
					".markdown-reading-view :is(.callout, .cs-heading-token, .cs-inline-callout)",
				),
			).map((callout) => {
				const icon = callout.querySelector<HTMLElement>(".callout-icon, .cs-callout-icon");
				if (!icon || getComputedStyle(icon).display === "none") return "none";
				const over = getComputedStyle(icon, "::after");
				if (![over.maskImage, over.backgroundImage].every((image) => ["none", ""].includes(image)))
					return "a drawing";
				// Obsidian puts an empty letter there, to line the icon up with the title.
				const written = over.content.replaceAll(/["\u200b]/g, "");
				if (!["none", "normal", ""].includes(written)) return written;
				const lucide = /lucide-([\w-]+)/.exec(icon.querySelector("svg")?.getAttribute("class") ?? "");
				return lucide?.[1] ?? (icon.textContent?.trim() || "a drawing");
			}),
		),
	);

const threeOf = (icon: string): string[] => [icon, icon, icon];

/** In the editor of Recipe: open the picker, do `pick` in it, and save the callout. */
async function changeIcon(pick: () => Promise<void>): Promise<void> {
	await pressEditCallout("Recipe");
	await openIconPicker();
	await pick();
	await confirmIcon();
	await saveCallout();
}

const upload = async (name: string, contents: string | Buffer): Promise<void> => {
	await chooseLibrary(CUSTOM);
	await pickFile(name, contents);
};

/** A red square, 2 by 2. */
const PNG = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==",
	"base64",
);
const BAD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" onload="window.hacked = 1"><script>window.hacked = 1</script><path d="M2 2h20v20H2z" onclick="window.hacked = 1"/></svg>`;
/** One square is colored by the stylesheet, the other by its own style. Every address in it is one too many. */
const STYLED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><style>@import url("https://example.com/a.css"); .a { fill: rgb(255, 0, 0); background: url(https://example.com/b.png) } .b { stroke: url(https://example.com/c) }</style><path class="a" d="M3 3h9v9H3z"/><path class="b" style="fill: rgb(0, 128, 0); cursor: url(https://example.com/d), auto" d="M12 12h9v9h-9z"/></svg>`;

story("The icon of a callout", () => {
	it("is one from Lucide, found by typing", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe"));
		await openNote("Icons.md", "> [!recipe] Title\n> text\n\n## [!recipe] Heading\n\n[!recipe]{pill}", "reading");
		await openSettings();
		await eventually(readDrawnIcons, threeOf("📌"));
		await openPage(text("settings.myCalloutTypes"));
		await changeIcon(async () => {
			await chooseLibrary(LUCIDE);
			await searchIcons("soup");
			await eventually(async () => (await readIcons())[0], "lucide-soup");
			await pressIcon("lucide-soup");
		});
		await eventually(readDrawnIcons, threeOf("soup"));
	});

	it("needs a choice, and says so when nothing matches", async () => {
		await pressEditCallout("Recipe");
		await openIconPicker();
		await chooseLibrary(text("iconPicker.emoji"));
		await press($(PICKER).$(`button=${text("iconPicker.confirm")}`));
		await noticeSays(text("iconPicker.chooseFirst"));
		await searchIcons("no such icon");
		await eventually(readIconMessage, [text("iconPicker.noResults")]);
	});

	it("is an emoji, with the tone that was chosen", async () => {
		await press($(`${PICKER} .icon-picker-skin-tone-picker .cs-dropdown-field`));
		await press($(`.icon-picker-skin-tone-label=${text("iconPicker.skinTone")} 3`));
		await searchIcons("waving hand");
		await pressIcon("waving hand");
		await confirmIcon();
		await saveCallout();
		await eventually(readDrawnIcons, threeOf("👋🏽"));
	});

	it("is one from Material, whose drawing is downloaded once", async () => {
		const pets =
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="M0-960h960V0H0z"/></svg>';
		const choosePets = (): Promise<void> =>
			changeIcon(async () => {
				await chooseLibrary(text("iconPicker.material"));
				await searchIcons("pets");
				await pressIcon("pets");
			});
		await inMainWindow(() => setInternet({ "rounded/pets/wght300/24px.svg": pets }));
		await choosePets();
		await eventually(readDrawnIcons, threeOf("a drawing"));
		await eventually(async () => (await readConfigFile(DATA_FILE))!.includes("M0-960h960V0H0z"), true);
	});

	it("is the same one in another style of Material", async () => {
		const sharp =
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="M9-951h942V-9H9z"/></svg>';
		await inMainWindow(() => setInternet({ "sharp/pets/wght300/24px.svg": sharp }));
		await changeIcon(async () => {
			await press($(`${PICKER} .icon-picker-style-select`));
			await pressMenuItem(text("iconPicker.materialStyleSharp"));
			await pressIcon("pets");
		});
		await eventually(async () => (await readConfigFile(DATA_FILE))!.includes("M9-951h942V-9H9z"), true);
	});

	it("is a picture from the computer", async () => {
		await changeIcon(async () => {
			await upload("dot.png", PNG);
			await eventually(readIcons, ["dot.png"]);
			await pressIcon("dot.png");
		});
		await eventually(readDrawnIcons, threeOf("a drawing"));
	});

	it("is an SVG without the scripts that were in it", async () => {
		await changeIcon(async () => {
			await upload("box.svg", BAD_SVG);
			await eventually(async () => (await readIcons()).sort(), ["box.svg", "dot.png"]);
			await pressIcon("box.svg");
		});
		await eventually(async () => (await readConfigFile(DATA_FILE))!.includes("M2 2h20v20H2z"), true);
		assert.doesNotMatch((await readConfigFile(DATA_FILE))!, /script|onload|onclick|hacked/);
		await eventually(readDrawnIcons, threeOf("a drawing"));
		assert.equal(await inMainWindow(() => browser.execute(() => "hacked" in window)), false);
	});

	it("is an SVG with the colors of its own stylesheet, and none of the addresses in it", async () => {
		await changeIcon(async () => {
			await dropFile($(`${PICKER} .icon-picker-grid`), "styled.svg", STYLED_SVG);
			await eventually(async () => (await readIcons()).includes("styled.svg"), true);
			await pressIcon("styled.svg");
		});
		await eventually(async () => (await readConfigFile(DATA_FILE))!.includes("M3 3h9v9H3z"), true);
		const saved = (await readConfigFile(DATA_FILE))!;
		assert.match(saved, /fill: ?rgb\(255, 0, 0\)/);
		assert.match(saved, /fill: ?rgb\(0, 128, 0\)/);
		assert.doesNotMatch(saved, /example\.com/);
	});

	it("is found among the pictures by its name", async () => {
		await pressEditCallout("Recipe");
		await openIconPicker();
		await searchIcons("DOT");
		await eventually(readIcons, ["dot.png"]);
		await searchIcons("no such picture");
		await eventually(() => readTexts(`${PICKER} .icon-picker-notice`), [text("iconPicker.noResults")]);
		await browser.keys(Key.Escape);
		await $(PICKER).waitForExist({ reverse: true });
		await press($(".callout-studio-editor-modal").$(`button=${text("editor.cancel")}`));
	});

	it("is not a file that is no picture, or that is there already", async () => {
		await pressEditCallout("Recipe");
		await openIconPicker();
		await upload("words.txt", "words");
		await noticeSays(text("iconPicker.customUnsupported", { name: "words.txt" }));
		await upload("broken.svg", "<svg");
		await noticeSays(text("iconPicker.customInvalidSvg", { name: "broken.svg" }));
		await upload("box.svg", BAD_SVG);
		await noticeSays(text("iconPicker.customDuplicate", { name: "box.svg" }));
		assert.deepEqual((await readIcons()).sort(), ["box.svg", "dot.png", "styled.svg"]);
	});

	it("falls back when its picture is deleted, which is asked first", async () => {
		// The button shows while the mouse is over the picture. A phone shows it always.
		const remove = async (): Promise<void> => {
			await $(`${PICKER} .icon-picker-cell[aria-label="box.svg"]`).moveTo();
			await press(
				$(`${PICKER} button[aria-label="${text("iconPicker.customDeleteConfirm", { name: "box.svg" })}"]`),
			);
		};
		await remove();
		await answerQuestion(text("confirm.cancel"));
		assert.deepEqual((await readIcons()).sort(), ["box.svg", "dot.png", "styled.svg"]);
		await remove();
		await answerQuestion(text("confirm.ok"));
		await eventually(async () => (await readIcons()).sort(), ["dot.png", "styled.svg"]);
		await browser.keys(Key.Escape);
		await $(PICKER).waitForExist({ reverse: true });
		await press($(".callout-studio-editor-modal").$(`button=${text("editor.cancel")}`));
	});

	it("is none", async () => {
		await pressEditCallout("Recipe");
		// Its ✕ shows while the mouse is over the icon, too.
		const icon = $(".callout-studio-editor-modal .cs-icon-tile");
		await icon.waitForStable();
		await icon.moveTo();
		await press($(".callout-studio-editor-modal").$(`aria/${text("editor.removeIcon")}`));
		await saveCallout();
		await eventually(readDrawnIcons, threeOf("none"));
	});
});
