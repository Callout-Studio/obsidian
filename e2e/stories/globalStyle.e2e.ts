/**
 * e2e/stories/globalStyle.e2e.ts — Global styling: every slider and switch of the three
 * formats, moved with the keyboard, and what each does to the note that is open. Only
 * its own format may change, and ↺ takes the change back.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import type { ChainablePromiseElement } from "webdriverio";
import { addCalloutIn, ownCallout } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, showNote } from "../support/notes";
import { drag, type Point } from "../support/pointer";
import {
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	pressBoxReset,
	pressSwitch,
	rowCalled,
	slideToEnd,
} from "../support/settingsScreen";
import { eventually, isPhone, press, readTexts, story, text } from "../support/story";

const NOTE = "> [!note] Block\n> text\n\nWords\n\n## [!tip] Heading\n\nWords [!info]{pill} words";
const NOW = ".markdown-reading-view";
const PREVIEW = ".cs-style-preview";
const FORMS = {
	block: ".callout",
	"block's title": ".callout .callout-title-inner",
	"block's text": ".callout .callout-content p",
	heading: ".cs-heading-callout",
	pill: ".cs-inline-callout",
};
type Form = keyof typeof FORMS;
type Looks = Record<Form, Record<string, string>>;

/** The parts of a form's look that Global styling reaches. */
const PARTS = [
	"borderTopLeftRadius",
	"borderTopWidth",
	"borderInlineEndWidth",
	"borderBottomWidth",
	"borderInlineStartWidth",
	"paddingTop",
	"paddingBottom",
	"fontSize",
] as const;

const readLooks = (where: string): Promise<Looks> =>
	browser.execute(
		(host, forms, parts) =>
			Object.fromEntries(
				Object.entries(forms).map(([form, selector]) => {
					const element = document.querySelector(`${host} ${selector}`);
					const look = element ? getComputedStyle(element) : null;
					return [form, Object.fromEntries(parts.map((part) => [part, look?.[part] ?? "not there"]))];
				}),
			) as Looks,
		where,
		FORMS,
		PARTS,
	);

const readNote = (): Promise<Looks> => inMainWindow(() => readLooks(NOW));

/** Which parts of which forms differ from `before`. */
async function readChanges(before: Looks): Promise<string[]> {
	const now = await readNote();
	return (Object.keys(FORMS) as Form[]).flatMap((form) =>
		PARTS.filter((part) => now[form][part] !== before[form][part]).map(
			(part) => `${form}: ${part} ${now[form][part]}`,
		),
	);
}

const rowOf = (name: string): ChainablePromiseElement => $(rowCalled(name).replace(".//", "//"));
const pressReset = (name: string): Promise<void> => press($(`aria/${text("settings.resetAction")}: ${name}`));

story("Global styling", () => {
	let before: Looks;
	const page = (role: "Regular" | "Heading" | "Inline"): Promise<void> =>
		openPage(text(`settings.calloutType${role}`));
	/** What moving the slider `name` changes; ↺ then takes it back. */
	const slider = async (name: string, changes: string[]): Promise<void> => {
		await slideToEnd(rowOf(name));
		await eventually(() => readChanges(before), changes);
		await pressReset(name);
		await eventually(() => readChanges(before), []);
	};

	it("rounds the corners of one format only", async () => {
		await closeWelcome();
		await openNote("Style.md", NOTE, "reading");
		await $(`${NOW} .cs-inline-callout`).waitForDisplayed();
		before = await readLooks(NOW);
		await openSettings();
		const rounding = text("settings.borderRadius");
		await page("Regular");
		await slider(rounding, ["block: borderTopLeftRadius 24px"]);
		await leavePage();
		await page("Heading");
		await slider(rounding, ["heading: borderTopLeftRadius 24px"]);
		await leavePage();
		await page("Inline");
		await slider(rounding, ["pill: borderTopLeftRadius 25px"]);
	});

	it("draws borders, as thick as they are set to", async () => {
		await pressSwitch(text("settings.borderTop"));
		await eventually(
			async () => (await readChanges(before)).some((change) => change.includes("borderTopWidth")),
			true,
		);
		await slideToEnd(rowOf(text("settings.borderWidth")));
		await eventually(() => readNote().then(({ pill }) => pill["borderTopWidth"]), "4px");
		assert.equal((await readNote()).block["borderTopWidth"], before.block["borderTopWidth"]);
		await pressBoxReset(text("settings.border"));
		await eventually(() => readChanges(before), []);
		assert.equal(await $(rowCalled(text("settings.borderWidth")).replace(".//", "//")).isDisplayed(), false);
	});

	it("shows the same in the preview over the controls", async () => {
		await slideToEnd(rowOf(text("settings.borderRadius")));
		await eventually(() => readLooks(PREVIEW).then(({ pill }) => pill["borderTopLeftRadius"]), "25px");
		await pressReset(text("settings.borderRadius"));
		await leavePage();
	});

	it("keeps the preview in sight on a computer while the page is scrolled", async () => {
		await page("Regular");
		await rowOf(text("settings.contentScale")).scrollIntoView({ block: "end" });
		const inSight = (): Promise<boolean> =>
			browser.execute((selector) => {
				const preview = document.querySelector(`${selector} .callout`)!;
				const { left, top, width, height } = preview.getBoundingClientRect();
				return preview.contains(document.elementFromPoint(left + width / 2, top + height / 2));
			}, PREVIEW);
		// A phone has no room for it, so there it goes with the page.
		await eventually(inSight, !(await isPhone()));
		await leavePage();
	});

	it("leaves a slider under the finger while a change arrives from elsewhere", async () => {
		await page("Regular");
		const track = rowOf(text("settings.borderRadius")).$("input[type=range]");
		await track.scrollIntoView({ block: "center" });
		await addCalloutIn(500, ownCallout("arrives", "Arrives"));
		const [{ x, y }, { width, height }] = [await track.getLocation(), await track.getSize()];
		const at = (part: number): Point => ({ x: Math.round(x + width * part), y: Math.round(y + height / 2) });
		await drag(at(0.2), at(1), 2500);
		await eventually(() => readChanges(before), ["block: borderTopLeftRadius 24px"]);
		await pressReset(text("settings.borderRadius"));
		await leavePage();
	});

	it("scales the title and the text of a block apart", async () => {
		await page("Regular");
		const grown = (form: Form): string => `${form}: fontSize ${parseFloat(before[form]["fontSize"]!) * 1.5}px`;
		await slider(text("settings.titleScale"), [grown("block's title")]);
		await slider(text("settings.contentScale"), [grown("block's text")]);
		await leavePage();
	});

	it("scales the text of an inline callout", async () => {
		await page("Inline");
		const size = parseFloat(before.pill["fontSize"]!);
		await slideToEnd(rowOf(text("settings.fontScaleGroup")));
		await eventually(async () => parseFloat((await readNote()).pill["fontSize"]!) > size, true);
		assert.deepEqual(
			(await readChanges(before)).filter((change) => !change.startsWith("pill: ")),
			[],
		);
		await pressReset(text("settings.fontScaleGroup"));
		await eventually(() => readChanges(before), []);
		await leavePage();
	});

	it("shows headings under each other while the space between them is dragged", async () => {
		await page("Heading");
		const gap = text("settings.headingGap");
		const space = (): Promise<string> =>
			inMainWindow(() => $(`${NOW} .cs-heading-callout`).getCSSProperty("margin-top")).then(
				({ value }) => value as string,
			);
		const demo = $(`${PREVIEW} .cs-gap-demo-render`);
		const natural = await space();
		const track = rowOf(gap).$("input[type=range]");
		await track.scrollIntoView({ block: "center" });
		assert.equal(await demo.isDisplayed(), false);
		const height = (await $(PREVIEW).getSize()).height;
		const pointerType = (await isPhone()) ? "touch" : "mouse";
		await browser.action("pointer", { parameters: { pointerType } }).move({ origin: track }).down().perform(true);
		await eventually(() => demo.isDisplayed(), true);
		// The page does not move away under the finger.
		assert.equal((await $(PREVIEW).getSize()).height, height);
		await browser.action("pointer", { parameters: { pointerType } }).up().perform();
		await eventually(() => demo.isDisplayed(), false);
		await eventually(async () => (await space()) !== natural, true);
		await pressReset(gap);
		await eventually(space, natural);
		await leavePage();
	});

	it("gives the title of a heading more room, above and below alike", async () => {
		await page("Heading");
		await slideToEnd(rowOf(text("settings.headingPadVertical")));
		await eventually(async () => {
			const { heading } = await readNote();
			return (
				heading["paddingTop"] === heading["paddingBottom"] &&
				heading["paddingTop"] !== before.heading["paddingTop"]
			);
		}, true);
		await pressBoxReset(text("settings.headingSpacingGroup"));
		await eventually(() => readChanges(before), []);
	});

	it("takes the fold arrow off the preview, and puts it back", async () => {
		const arrow = (): Promise<boolean> =>
			readTexts(`${PREVIEW} .cs-fold-arrow`).then((arrows) => arrows.length > 0);
		assert.equal(await arrow(), true);
		await pressSwitch(text("settings.headingFoldArrow"));
		await eventually(arrow, false);
		await leavePage();
	});

	it("is still there after Obsidian starts again", async () => {
		await page("Regular");
		await slideToEnd(rowOf(text("settings.borderRadius")));
		await eventually(() => readChanges(before), ["block: borderTopLeftRadius 24px"]);
		await browser.pause(1000);
		await browser.switchToWindow((await browser.getWindowHandles())[0]!);
		await browser.reloadObsidian();
		await $(`${NOW} .callout`).waitForDisplayed();
		await eventually(() => readLooks(NOW).then(({ block }) => block["borderTopLeftRadius"]), "24px");
		await showNote("Style.md", "live preview");
		await $(".markdown-source-view .cs-heading-callout").waitForDisplayed();
		assert.equal(await $(".markdown-source-view .cs-fold-arrow").isExisting(), false);
	});
});
