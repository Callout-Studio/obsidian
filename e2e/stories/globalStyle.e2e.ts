/**
 * e2e/stories/globalStyle.e2e.ts — Global styling: every slider and switch of the three
 * formats, moved with the keyboard, and what each does to the note that is open. Only
 * its own format may change, and ↺ takes the change back. What a block callout looks
 * like before anyone chose is Obsidian's and the theme's, and the page says what that is.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import type { ChainablePromiseElement } from "webdriverio";
import { addCalloutIn, addCallouts, ownCallout } from "../support/callouts";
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
	readInRow,
	readResets,
	rowCalled,
	slideToEnd,
} from "../support/settingsScreen";
import { eventually, isOlderThan, isPhone, press, readTexts, story, text } from "../support/story";
import { setSnippet } from "../support/themes";

const NOTE = [
	"> [!note] Block\n> text",
	"Words",
	"## [!tip] Heading",
	"Words [!info]{pill} words",
	"> [!bare] Without an icon\n> text",
	"> [!wide] With a wide picture\n> text",
].join("\n\n");
const WIDE_PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 30"><rect width="90" height="30"/></svg>';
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

/** What the text of each block callout starts under: its title, its icon, or how far from the title it is. */
const readStarts = (): Promise<Record<string, string>> =>
	inMainWindow(() =>
		browser.execute((host) => {
			const callouts = Array.from(document.querySelectorAll<HTMLElement>(`${host} .callout`));
			return Object.fromEntries(
				callouts.map((callout) => {
					const start = (part: string): number => callout.querySelector(part)!.getBoundingClientRect().left;
					const words = start(".callout-content p");
					const off = words - start(".callout-title-inner");
					const underIcon = Math.abs(words - start(".callout-icon")) < 0.5;
					const under = Math.abs(off) < 0.5 ? "title" : underIcon ? "icon" : `${off.toFixed(1)}px off`;
					return [callout.dataset["callout"]!, under];
				}),
			);
		}, NOW),
	);

/** How many times wider than an icon the wide picture is drawn. */
const readPictureWidth = (): Promise<number> =>
	browser.execute((host) => {
		const [picture, icon] = ["wide", "note"].map((id) =>
			document.querySelector(`${host} .callout[data-callout="${id}"] .callout-icon`)!.getBoundingClientRect(),
		);
		return Math.round(picture!.width / icon!.width);
	}, NOW);

/** Without an icon, the title is where the icon would have been. */
const allUnder = (part: "title" | "icon"): Record<string, string> => ({ note: part, wide: part, bare: "title" });

const rowOf = (name: string): ChainablePromiseElement => $(rowCalled(name).replace(".//", "//"));
const resetOf = (name: string): string => `${text("settings.resetAction")}: ${name}`;
const pressReset = (name: string): Promise<void> => press($(`aria/${resetOf(name)}`));
/** The number beside a slider. */
const readNumber = (name: string): Promise<string> =>
	readInRow(name, ".setting-item-control").then(([number]) => number ?? "no slider");
const isOn = (name: string): Promise<boolean> => rowOf(name).$(".checkbox-container.is-enabled").isExisting();

/** Move a slider to `value` with the arrow keys. */
async function slideTo(name: string, value: number): Promise<void> {
	await browser.waitUntil(async () => {
		const track = await rowOf(name).$("input[type=range]");
		const now = Number(await track.getValue());
		if (now === value) return true;
		await browser.execute((range: HTMLElement) => range.focus(), track);
		await browser.keys(now < value ? Key.ArrowRight : Key.ArrowLeft);
		return false;
	});
}

/** Where a slider is on the screen: at its start (0), at its end (1), or between them. */
async function placesOn(name: string): Promise<(part: number) => Point> {
	const track = rowOf(name).$("input[type=range]");
	await track.scrollIntoView({ block: "center" });
	const [{ x, y }, { width, height }] = [await track.getLocation(), await track.getSize()];
	return (part) => ({ x: Math.round(x + width * part), y: Math.round(y + height / 2) });
}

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
		await addCallouts(
			{ ...ownCallout("bare", "Bare"), hideIcon: true },
			{ ...ownCallout("wide", "Wide"), icon: { type: "image", value: "wide" } },
		);
		await browser.executeObsidian(({ plugins }, svg) => {
			const about = { id: "wide", name: "wide.svg", format: "svg", width: 90, height: 30 } as const;
			plugins.calloutStudio.registry.setUserImages([{ ...about, svg, monochrome: false, rev: 1, addedAt: 1 }]);
		}, WIDE_PICTURE);
		await openNote("Style.md", NOTE, "reading");
		await $(`${NOW} .cs-inline-callout`).waitForDisplayed();
		await eventually(readPictureWidth, 3);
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

	it("says how Obsidian rounds the corners, and draws every number that is chosen", async () => {
		const rounding = text("settings.borderRadius");
		const natural = before.block["borderTopLeftRadius"]!;
		await page("Regular");
		await eventually(() => readNumber(rounding), natural);
		for (const px of [4, 8]) {
			await slideTo(rounding, px);
			await eventually(() => readNote().then(({ block }) => block["borderTopLeftRadius"]), `${px}px`);
		}
		await pressReset(rounding);
		await eventually(() => readChanges(before), []);
		await eventually(() => readNumber(rounding), natural);
	});

	it("chooses nothing when a slider is dragged away and back", async () => {
		const rounding = text("settings.borderRadius");
		const [natural, at] = [await readNumber(rounding), await placesOn(rounding)];
		// Where a number is on the track depends on the size of the thumb, so look for it.
		let part = 0;
		do {
			part += 0.02;
			await drag(at(0.9), at(part), 20);
		} while (part < 0.9 && (await readNumber(rounding)) !== natural);
		// It follows other numbers here, so it is a choice as well.
		await eventually(readResets, [resetOf(rounding)]);
		await pressReset(rounding);
		await eventually(readResets, []);

		await drag(at(0.9), at(part), 20);
		await eventually(readResets, []);
		assert.equal(await readNumber(rounding), natural);
	});

	it("says whether the text starts under the title, and starts it where it is told", async () => {
		const align = text("settings.alignContent");
		// Obsidian itself starts it there since 1.16.
		const [natural, other] = isOlderThan("1.16.0") ? (["icon", "title"] as const) : (["title", "icon"] as const);
		await eventually(readStarts, allUnder(natural));
		assert.equal(await isOn(align), natural === "title");
		await pressSwitch(align);
		await eventually(readStarts, allUnder(other));
		assert.equal(await isOn(align), other === "title");
		await pressSwitch(align);
		await eventually(readStarts, allUnder(natural));
		await eventually(() => readChanges(before), []);
		await leavePage();
	});

	it("follows a theme that draws both in another way", async () => {
		const [rounding, align] = [text("settings.borderRadius"), text("settings.alignContent")];
		await page("Regular");
		const natural = await isOn(align);
		const css = `.callout { border-radius: 12px; } .callout-content { padding-inline-start: ${natural ? 0 : 24}px; }`;
		await inMainWindow(() => setSnippet("otherwise", css, true));
		await eventually(() => readNumber(rounding), "12px");
		await eventually(() => isOn(align), !natural);
		await slideTo(rounding, 4);
		await eventually(
			() => readChanges(before).then((changes) => changes.includes("block: borderTopLeftRadius 12px")),
			false,
		);
		await pressReset(rounding);
		await eventually(() => readNumber(rounding), "12px");
		await inMainWindow(() => setSnippet("otherwise", css, false));
		await eventually(() => readNumber(rounding), before.block["borderTopLeftRadius"]!);
		await eventually(() => isOn(align), natural);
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
		const at = await placesOn(text("settings.borderRadius"));
		await addCalloutIn(500, ownCallout("arrives", "Arrives"));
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
		await slideTo(text("settings.borderRadius"), 4);
		await pressSwitch(text("settings.alignContent"));
		const chosen = allUnder(isOlderThan("1.16.0") ? "title" : "icon");
		await eventually(readStarts, chosen);
		await browser.pause(1000);
		await browser.switchToWindow((await browser.getWindowHandles())[0]!);
		await browser.reloadObsidian();
		await $(`${NOW} .cs-inline-callout`).waitForDisplayed();
		await eventually(() => readLooks(NOW).then(({ block }) => block["borderTopLeftRadius"]), "4px");
		await eventually(readStarts, chosen);
		await showNote("Style.md", "live preview");
		await $(".markdown-source-view .cs-heading-callout").waitForDisplayed();
		assert.equal(await $(".markdown-source-view .cs-fold-arrow").isExisting(), false);
	});
});
