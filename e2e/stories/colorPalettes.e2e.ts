/**
 * e2e/stories/colorPalettes.e2e.ts — the colors the user saves: made, used by a callout
 * and by a word after `|`, changed, renamed and deleted, with a note open all along.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import type { ChainablePromiseElement } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, ownCallout } from "../support/callouts";
import { cancelCallout, pickColor, pressEditCallout, saveCallout } from "../support/calloutEditor";
import { closeWelcome } from "../support/firstLaunch";
import { chooseFromField } from "../support/listField";
import { openNote } from "../support/notes";
import { dismissNotices, noticeSays } from "../support/notices";
import { answerNoteQuestion, answerQuestion, readNoteQuestion } from "../support/questions";
import {
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	readList,
	rowCalled,
	slideToEnd,
} from "../support/settingsScreen";
import { eventually, press, readTexts, story, text, typeInto } from "../support/story";

const NOTE = "> [!recipe] By its palette\n> text\n\n> [!note|sea] By a word\n> text";
const EDITOR = `(//*[contains(concat(@class, " "), "modal ")])[last()]`;

/** A row of the palette editor. */
const field = (name: string): ChainablePromiseElement => $(EDITOR).$(rowCalled(text(name)));
const save = (): ChainablePromiseElement => $(`${EDITOR}//button[normalize-space()="${text("palette.save")}"]`);

/** Pick `color` in a row. The system's own color window cannot be pressed from a test. */
async function setColor(row: string, color: string): Promise<void> {
	const input = field(row).$("input[type=color]");
	await input.waitForDisplayed();
	await browser.execute(
		(dot: HTMLInputElement, hex) => {
			dot.value = hex;
			for (const event of ["input", "change"]) dot.dispatchEvent(new Event(event, { bubbles: true }));
		},
		await input,
		color,
	);
}

async function saveCompletely(): Promise<void> {
	const button = save();
	await press(button);
	await button.waitForExist({ reverse: true });
}

const pressEditPalette = (name: string): Promise<void> =>
	press($(`aria/${text("settings.editPaletteAria", { name })}`));

/** What a callout of the note is drawn with: its title's color, and what is behind it. */
const readLook = (id: string): Promise<{ color: string; back: string; image: string }> =>
	inMainWindow(() =>
		browser.execute((type) => {
			const callout = document.querySelector(`.markdown-reading-view .callout[data-callout=${type}]`)!;
			const { backgroundColor, backgroundImage } = getComputedStyle(callout);
			return {
				color: getComputedStyle(callout.querySelector(".callout-title")!).color,
				back: backgroundColor,
				image: backgroundImage,
			};
		}, id),
	);

const colorOf = async (id: string): Promise<string> => (await readLook(id)).color;
const readRows = (): Promise<string[]> =>
	readTexts('.setting-item:has([aria-label^="Edit palette"]) .setting-item-name');
const openPalettes = (): Promise<void> => openPage(text("settings.customPalettes"));

async function editRecipe(act: () => Promise<void>): Promise<void> {
	await openPage(text("settings.myCalloutTypes"));
	await pressEditCallout("Recipe");
	await act();
	await leavePage();
}

story("Saved color palettes", () => {
	it("starts with none, and saves the first", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe"));
		await openNote("Colors.md", NOTE, "reading");
		await openSettings();
		await openPalettes();
		assert.equal((await readList()).message, text("settings.customPalettesEmpty"));
		await press($(`aria/${text("settings.newPalette")}`));
		await typeInto(field("palette.name").$("input"), "Sea");
		await setColor("palette.baseColor", "#006688");
		await saveCompletely();
		await eventually(readRows, ["Sea"]);
		await leavePage();
	});

	it("colors a callout that uses it, and one that names it after |", async () => {
		await editRecipe(async () => {
			await pickColor("Sea");
			await saveCallout();
		});
		await eventually(() => colorOf("recipe"), "rgb(0, 102, 136)");
		await eventually(() => colorOf("note"), "rgb(0, 102, 136)");
	});

	it("changes both when its color changes", async () => {
		await openPalettes();
		await pressEditPalette("Sea");
		await setColor("palette.baseColor", "#884400");
		await saveCompletely();
		await eventually(() => colorOf("recipe"), "rgb(136, 68, 0)");
		await eventually(() => colorOf("note"), "rgb(136, 68, 0)");
	});

	it("draws a gradient, and nothing at all, behind a callout", async () => {
		await pressEditPalette("Sea");
		await chooseFromField(field("palette.bgStyle"), text("palette.bgGradient"));
		await press($("aria/135°"));
		await saveCompletely();
		await eventually(async () => (await readLook("recipe")).image.includes("linear-gradient(135deg"), true);
		await pressEditPalette("Sea");
		await chooseFromField(field("palette.bgStyle"), text("palette.bgTransparent"));
		await saveCompletely();
		await eventually(
			() => readLook("recipe").then(({ back, image }) => [back, image]),
			["rgba(0, 0, 0, 0)", "none"],
		);
	});

	it("makes the background stronger, and the title a gradient of two colors", async () => {
		await pressEditPalette("Sea");
		await chooseFromField(field("palette.bgStyle"), text("palette.bgSolid"));
		await saveCompletely();
		const before = await readLook("recipe");
		await pressEditPalette("Sea");
		await slideToEnd(field("palette.bgIntensity"));
		await saveCompletely();
		await eventually(async () => (await readLook("recipe")).back !== before.back, true);
		assert.equal((await readLook("recipe")).color, before.color);

		await pressEditPalette("Sea");
		await chooseFromField(field("palette.bgStyle"), text("palette.bgGradient"));
		await setColor("palette.gradientTo", "#0000ff");
		await field("palette.gradientText").$(".checkbox-container").click();
		await browser.execute((turn: HTMLElement) => turn.focus(), await $(EDITOR).$("aria/90°"));
		await browser.keys(Key.Enter);
		await saveCompletely();
		await eventually(async () => (await readLook("recipe")).image.includes("linear-gradient(90deg"), true);
		await eventually(
			() =>
				inMainWindow(() =>
					$(".markdown-reading-view .callout[data-callout=recipe] .callout-title-inner").getCSSProperty(
						"background-clip",
					),
				).then(({ value }) => String(value).split(",")[0]),
			"text",
		);
		await pressEditPalette("Sea");
		await chooseFromField(field("palette.bgStyle"), text("palette.bgTransparent"));
		await saveCompletely();
	});

	it("shows Obsidian dark while its dark colors are looked at, and light again after", async () => {
		const isDark = (): Promise<boolean> => browser.execute(() => document.body.classList.contains("theme-dark"));
		await pressEditPalette("Sea");
		assert.equal(await isDark(), false);
		await press($(`${EDITOR}//*[@aria-label="${text("palette.showDarkMode")}"]`));
		await eventually(isDark, true);
		await press($(`${EDITOR}//button[normalize-space()="${text("editor.cancel")}"]`));
		await eventually(isDark, false);
	});

	it("has colors of its own for light and for dark, and says when the text is hard to read", async () => {
		const readWarnings = (): Promise<string[]> => readTexts(".cs-palette-contrast-line");
		const pressAria = (name: string): Promise<void> => press($(`${EDITOR}//*[@aria-label="${text(name)}"]`));
		await pressEditPalette("Sea");
		await chooseFromField(field("palette.bgStyle"), text("palette.bgSolid"));
		await pressAria("palette.colorViewAdvanced");
		await setColor("palette.accentColor", "#003355");
		await setColor("palette.backgroundColorChannel", "#ddeeff");
		await eventually(readWarnings, []);
		await setColor("palette.textColorChannel", "#ccddee");
		await eventually(readWarnings, [text("editor.contrastWarning")]);
		assert.equal((await $$(".cs-contrast-badge:not(.cs-hidden)").getElements()).length, 1);
		await setColor("palette.textColorChannel", "#112233");
		await eventually(readWarnings, []);
		await pressAria("palette.showDarkMode");
		await setColor("palette.accentColor", "#99ccff");
		await saveCompletely();
		await eventually(() => colorOf("recipe"), "rgb(0, 51, 85)");
		const light = await readLook("recipe");
		await inMainWindow(() => browser.execute(() => document.body.classList.replace("theme-light", "theme-dark")));
		await eventually(() => colorOf("recipe"), "rgb(153, 204, 255)");
		assert.notEqual((await readLook("recipe")).back, light.back);
		await inMainWindow(() => browser.execute(() => document.body.classList.replace("theme-dark", "theme-light")));
		// One base color again, as before.
		await pressEditPalette("Sea");
		await pressAria("palette.colorViewSimple");
		await setColor("palette.baseColor", "#884400");
		await saveCompletely();
		await eventually(() => colorOf("recipe"), "rgb(136, 68, 0)");
	});

	it("is not saved under a name or with colors that are taken", async () => {
		await press($(`aria/${text("settings.newPalette")}`));
		await typeInto(field("palette.name").$("input"), "sea");
		await press(save());
		await noticeSays(text("palette.saveBlockedName"));
		await typeInto(field("palette.name").$("input"), "Sand");
		await setColor("palette.baseColor", "#ddcc88");
		await saveCompletely();
		await eventually(readRows, ["Sand", "Sea"]);
	});

	it("asks about the notes that name it when it is renamed", async () => {
		await pressEditPalette("Sea");
		await typeInto(field("palette.name").$("input"), "Ocean");
		await press(save());
		assert.ok((await readNoteQuestion()).join(" ").includes("ocean"));
		// The other answer first, and then another mind.
		await press($$(".cs-option-box")[0]!);
		await answerNoteQuestion("change");
		await eventually(() => inMainWindow(() => obsidianPage.read("Colors.md")), NOTE.replace("|sea", "|ocean"));
		await eventually(readRows, ["Ocean", "Sand"]);
		await eventually(() => colorOf("note"), "rgb(136, 68, 0)");
		await dismissNotices();
	});

	it("is made from the list of colors in a callout, with the name that was looked for", async () => {
		const readColor = (): Promise<string[]> => readTexts(".cs-palette-combobox .cs-dropdown-field");
		await leavePage();
		await editRecipe(async () => {
			await pickColor("olive", text("autocomplete.createNew", { name: "olive" }));
			assert.equal(await field("palette.name").$("input").getValue(), "olive");
			await setColor("palette.baseColor", "#667700");
			await saveCompletely();
			await eventually(readColor, ["olive"]);
			// A name that is taken is only found, and the last row starts from nothing.
			await press($(".cs-palette-combobox .cs-dropdown-field"));
			await typeInto($(".cs-palette-combobox input"), "OLIVE");
			await eventually(() => readTexts(".cs-palette-combobox [role=option]"), ["olive"]);
			await browser.keys(Key.Escape);
			await pickColor("", text("settings.newPalette"));
			assert.equal(await field("palette.name").$("input").getValue(), "");
			await press($(`${EDITOR}//button[normalize-space()="${text("editor.cancel")}"]`));
			await save().waitForExist({ reverse: true });
			await eventually(readColor, ["olive"]);
			await cancelCallout();
		});
		await openPalettes();
		await eventually(readRows, ["Ocean", "olive", "Sand"]);
	});

	it("takes the color that is there already, when a new one is made the same", async () => {
		const readColor = (): Promise<string[]> => readTexts(".cs-palette-combobox .cs-dropdown-field");
		await leavePage();
		await editRecipe(async () => {
			await pickColor("", text("settings.newPalette"));
			await setColor("palette.baseColor", "#667700");
			const use = $(EDITOR).$(".cs-link-btn-inline");
			await use.waitForDisplayed();
			await press(use);
			await save().waitForExist({ reverse: true });
			await eventually(readColor, ["olive"]);
			await cancelCallout();
		});
		await openPalettes();
		await eventually(readRows, ["Ocean", "olive", "Sand"]);
	});

	it("leaves a callout its colors when it is deleted, and can be restored from there", async () => {
		await press($(rowCalled("Ocean").replace(".//", "//")).$(`aria/${text("confirm.ok")}`));
		assert.ok((await $(EDITOR).getText()).includes(text("settings.deletePaletteBodyLinkedOne")));
		await answerQuestion(text("confirm.ok"));
		await eventually(readRows, ["olive", "Sand"]);
		await leavePage();
		assert.equal(await colorOf("recipe"), "rgb(136, 68, 0)");
		assert.notEqual(await colorOf("note"), "rgb(136, 68, 0)");
		await editRecipe(async () => {
			await eventually(
				() => readTexts(".cs-palette-combobox .cs-dropdown-field"),
				[text("editor.paletteDeleted")],
			);
			await press($(EDITOR).$(`aria/${text("editor.colorsDescDeletedLink")}`));
			await saveCompletely();
			await cancelCallout();
		});
		await openPalettes();
		await eventually(async () => [String((await readRows()).length)], ["3"]);
	});
});
