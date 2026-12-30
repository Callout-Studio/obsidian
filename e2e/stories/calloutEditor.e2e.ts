/**
 * e2e/stories/calloutEditor.e2e.ts — the window that makes and changes a callout: its
 * name and IDs, whom an ID belongs to, the preview, and when it does not save.
 *
 * The icon, the colors, and what a change does to the notes have stories of their own.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import {
	addId,
	cancelCallout,
	editorIsClosed,
	pressAddCallout,
	pressEditCallout,
	pickColor,
	pressSaveCallout,
	readIdMessage,
	readIds,
	removeId,
	saveCallout,
	typeId,
	typeName,
} from "../support/calloutEditor";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawing, readDrawn } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { closeMenu, readMenu, rightClick } from "../support/menu";
import { dismissNotices, noticeSays } from "../support/notices";
import { openNote, readSource } from "../support/notes";
import {
	box,
	closeSettings,
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	rowCalled,
	slideToEnd,
} from "../support/settingsScreen";
import {
	eventually,
	eventuallyEach,
	isPhone,
	pasteInField,
	press,
	readTexts,
	settled,
	story,
	text,
} from "../support/story";

const NOTE = "## [!quiet] Q\n\nA [!quiet]\n\n> [!quiet] Q\n\n> [!other] An ID of Mine";
const PREVIEW = ".cs-live-preview-container";

/** What is typed as the name, and the ID it gives. */
const NAMES = {
	"My Note!": "my note",
	"  Two   words  ": "two words",
	"A - B": "a b",
	"Q|A [x]": "qa x",
	"🎯 Goal": "goal",
	"שָׁלוֹם עולם": "שָׁלוֹם עולם",
	हिन्दी: "हिन्दी",
	"注意 2": "注意 2",
	// No letter and no digit: no ID.
	"🎯": "",
};

const taken = (key: string, id: string, name: string): string =>
	text(`editor.${key}`, { id, name, link: text("editor.idMoveHere") });
/** What is typed as another ID, and what is said about it. */
const TAKEN = {
	free: "",
	mine: taken("idOwnedByMain", "mine", "Mine"),
	other: taken("idOwnedBy", "other", "Mine"),
	"Second-ID": taken("idOwnedBy", "second id", "Mine"),
	tip: taken("idBuiltInStock", "tip", "Tip"),
	hint: taken("idBuiltInStock", "hint", "Tip"),
	fresh: text("editor.idAlreadyHere"),
};

/** The callouts that are drawn in the preview. */
const readPreview = async (): Promise<string[]> =>
	(await readDrawn(`${PREVIEW} .cm-content > :is(.cm-line, .cm-embed-block)`)).filter((line) => line.includes("<"));
/** A callout called `name`, in the three forms. The preview gives it an ID that no note has. */
const preview = (name: string): string[] => [
	`<heading new-callout-preview: ${name}>`,
	`Here is an inline <inline new-callout-preview: ${name}> callout inside a paragraph.`,
	`<block new-callout-preview: ${name}> ${text("editor.loremIpsumShort")}`,
];

const ICONS = {
	heading: ".cs-heading-callout .cs-callout-icon",
	inline: ".cs-inline-callout .cs-callout-icon",
	block: ".callout-icon",
};
/** How wide the icon of each form is drawn in `where`. */
const readIcons = (where: string): Promise<Record<string, number>> =>
	browser.execute(
		(host, icons) =>
			Object.fromEntries(
				Object.entries(icons).map(([form, icon]) => [
					form,
					document.querySelector(`${host} ${icon}`)?.getBoundingClientRect().width ?? 0,
				]),
			),
		where,
		ICONS,
	);

/** The IDs in the row of the callout called `name`, also those that a narrow row counts instead. */
const readRowIds = (name: string): Promise<string[]> =>
	$(rowCalled(name).replace(".//", "//"))
		.$$(".callout-studio-row-syntax:not(.callout-studio-row-more)")
		.map((id) => id.getProperty("textContent") as Promise<string>);

/** The ID that has the keyboard, or that the field has it. */
const readFocus = (): Promise<string> =>
	browser.execute(
		() =>
			document.activeElement?.closest("[data-tag]")?.getAttribute("data-tag") ??
			document.activeElement!.className,
	);
const FIELD = "cs-tag-input-field cs-text-control";

story("The window that edits a callout", () => {
	before(async () => {
		await closeWelcome();
		await addCallouts(ownCallout("mine", "Mine", ["other", "second id"]), ownCallout("quiet", "Quiet"));
		await openNote("Editor.md", NOTE, "reading");
		await openSettings();
		await openPage(text("settings.myCalloutTypes"));
	});

	it("gives a new callout an ID from its name", async () => {
		await pressAddCallout();
		// Ready to type in, where that brings up no keyboard over the window.
		const readFocus = (): Promise<string | undefined> => browser.execute(() => document.activeElement?.tagName);
		assert.equal((await settled(async () => [(await readFocus()) ?? ""]))[0] === "INPUT", !(await isPhone()));
		await eventuallyEach(NAMES, async (name) => {
			await typeName(name);
			return async () => (await readIds()).join();
		});
	});

	it("says who has an ID, and why it cannot be used", async () => {
		await typeName("Fresh");
		await eventuallyEach(TAKEN, async (id) => {
			await addId(id);
			return async () => {
				const message = await readIdMessage();
				if (id === "free" && (await readIds()).includes(id)) await removeId(id);
				return message;
			};
		});
		assert.deepEqual(await readIds(), ["fresh"]);
	});

	it("takes an ID from another callout, only when it is saved", async () => {
		await addId("other");
		await press($(`button=${text("editor.idMoveHere")}`));
		await eventually(readIds, ["fresh", "other"]);
		await eventually(readIdMessage, `${taken("idMoving", "other", "Mine")}\n${text("editor.idMovingNotes")}`);
		await eventually(() => readRowIds("Mine"), ["[!mine]", "[!other]", "[!second id]"]);
		await saveCallout();
		await eventually(() => readRowIds("Mine"), ["[!mine]", "[!second id]"]);
		await eventually(() => readRowIds("Fresh"), ["[!fresh]", "[!other]"]);
	});

	it("adds and takes off IDs with the keyboard alone", async () => {
		await pressEditCallout("Mine");
		await addId("one");
		await browser.keys([..."two,"]);
		await eventually(readIds, ["mine", "second id", "one", "two"]);
		// In the empty field it steps onto the last ID, and there it takes it off.
		await browser.keys(Key.Backspace);
		await eventually(readFocus, "two");
		await browser.keys(Key.Backspace);
		await eventually(readFocus, "one");
		await browser.keys(Key.ArrowLeft);
		await eventually(readFocus, "second id");
		// Where the text goes from right to left, so do the arrows.
		await browser.execute(() => (document.querySelector<HTMLElement>(".cs-tag-row")!.style.direction = "rtl"));
		await browser.keys(Key.ArrowRight);
		await eventually(readFocus, "mine");
		await browser.keys(Key.ArrowLeft);
		await eventually(readFocus, "second id");
		await browser.keys(Key.Delete);
		await eventually(readIds, ["mine", "one"]);
		await eventually(readFocus, "mine");
		// The ID of the name stays, and says why.
		await browser.keys(Key.Backspace);
		await noticeSays(text("editor.idCannotDelete"));
		// Esc leaves the IDs, and not the window.
		await browser.keys(Key.Escape);
		await eventually(readFocus, FIELD);
		assert.deepEqual(await readIds(), ["mine", "one"]);
	});

	it("adds every ID that is pasted, until there is no room", async () => {
		await press($(".cs-tag-input-field"));
		await pasteInField(Array.from({ length: 12 }, (_, i) => `pasted ${i}`).join("\n"));
		await eventually(async () => (await readIds()).length, 10);
		await eventually(readIdMessage, text("editor.maxIds", { max: "10" }));
		assert.equal(await $(".cs-tag-input-field").isEnabled(), false);
		await removeId("pasted 0");
		await eventually(readIdMessage, "");
		assert.equal(await $(".cs-tag-input-field").isEnabled(), true);
	});

	it("saves nothing on Esc, also right after an ID was taken off", async () => {
		await typeName("Changed my mind");
		await removeId("pasted 1");
		await browser.keys(Key.Escape);
		await editorIsClosed();
		assert.deepEqual(await readRowIds("Mine"), ["[!mine]", "[!second id]"]);
	});

	it("adds an ID with the button beside the field, and says why the first one stays", async () => {
		await pressEditCallout("Mine");
		await typeId("beside");
		await press($(".cs-tag-add-btn"));
		await eventually(readIds, ["mine", "second id", "beside"]);
		await press($(`aria/${text("editor.idLinkedToName")}`));
		await noticeSays(text("editor.idCannotDelete"));
		await dismissNotices();
		await cancelCallout();
	});

	it("says why it does not save", async () => {
		await pressEditCallout("Mine");
		await pressSaveCallout();
		await noticeSays(text("editor.noChangesToSave"));
		await typeName("Quiet");
		await pressSaveCallout();
		await noticeSays(text("editor.idConflict"));
		await cancelCallout();
		await pressAddCallout();
		await pressSaveCallout();
		await noticeSays(text("editor.nameRequired"));
		await cancelCallout();
	});

	it("shows the callout as it is typed, in a preview that cannot be edited", async () => {
		await pressEditCallout("Mine");
		await eventually(readPreview, preview("Mine"));
		await typeName("Still [mine] & 1 < 2");
		await eventually(readPreview, preview("Still [mine] & 1 < 2"));
		await press($(`${PREVIEW} .cs-heading-callout`));
		await browser.keys("x");
		await noticeSays(text("editor.previewReadOnly"));
		// What is pressed shows how it is written, as in a note.
		await eventually(
			async () => (await readPreview())[0],
			"<heading new-callout-preview (no icon): ## [!new-callout-preview] Still [mine] & 1 < 2>",
		);
		if (!(await isPhone())) {
			await rightClick($(`${PREVIEW} .cs-callout-payload`));
			const items = await readMenu();
			assert.ok(
				items.length > 0 && !items.some((item) => /insert|wrap|format|paragraph/i.test(item)),
				items.join(),
			);
			await closeMenu();
		}
	});

	it("shows a color under the pointer, and takes it only when it is pressed", async () => {
		if (await isPhone()) return;
		const readAccent = async (): Promise<string> =>
			(await $(`${PREVIEW} .callout-title`).getCSSProperty("color")).value ?? "";
		const before = await readAccent();
		await press($(".cs-palette-combobox .cs-dropdown-field"));
		await $(".cs-palette-combobox").$$("[role=option]")[3]!.moveTo();
		await browser.waitUntil(async () => (await readAccent()) !== before);
		await browser.keys(Key.Escape);
		await eventually(readAccent, before);
	});

	it("gives the keyboard back to the note", async () => {
		// The preview is an editor of Obsidian's, and commands go to the last one that was used.
		await cancelCallout();
		await inMainWindow(() => eventually(readSource, NOTE));
	});

	it("starts a new callout with the look of the default one", async () => {
		await pressAddCallout();
		await eventually(() => $(`${PREVIEW} .callout-icon svg`).getAttribute("class"), "svg-icon lucide-pencil");
		await cancelCallout();
	});

	it("sizes the icon of one form, as it is then in the note", async () => {
		const readNote = (): Promise<Record<string, number>> => inMainWindow(() => readIcons(".markdown-reading-view"));
		await pressEditCallout("Quiet");
		const [preview, note] = [await readIcons(PREVIEW), await readNote()];
		/** How many times larger each icon became. */
		const growth = (now: Record<string, number>, before: Record<string, number>): number[] =>
			Object.keys(ICONS).map((form) => Math.round((now[form]! / before[form]!) * 10) / 10);
		await slideToEnd(box(text("editor.blockIconAdjustments")).$(rowCalled(text("editor.size"))));
		await eventually(async () => growth(await readIcons(PREVIEW), preview), [1, 1, 1.5]);
		assert.deepEqual(growth(await readNote(), note), [1, 1, 1]);
		await saveCallout();
		await eventually(async () => growth(await readNote(), note), [1, 1, 1.5]);
	});

	it("moves the icon of one form, and puts a built-in callout's back with ↺", async () => {
		await leavePage();
		await openPage(text("settings.builtInCallouts"));
		await pressEditCallout("Tip");
		const group = box(text("editor.inlineIconAdjustments"));
		const readPlace = (): Promise<string> =>
			browser.execute((selector) => {
				const icon = document.querySelector(selector)!.getBoundingClientRect();
				const text = document
					.querySelector(".cs-live-preview-container .cs-inline-callout")!
					.getBoundingClientRect();
				return `${Math.round(icon.x - text.x)}, ${Math.round(icon.y - text.y)}`;
			}, `${PREVIEW} ${ICONS.inline}`);
		const before = await readPlace();
		const [x = 0, y = 0] = before.split(", ").map(Number);
		await slideToEnd(group.$(rowCalled(text("editor.horizontalOffset"))));
		await eventually(async () => Number((await readPlace()).split(", ")[0]) > x, true);
		await slideToEnd(group.$(rowCalled(text("editor.verticalOffset"))));
		await eventually(async () => Number((await readPlace()).split(", ")[1]) > y, true);
		await press($(`aria/${text("settings.resetAction")}: ${text("editor.inlineIconAdjustments")}`));
		await eventually(readPlace, before);
		await cancelCallout();
	});

	it("puts the colors of a built-in callout back with ↺", async () => {
		const readColor = (): Promise<string[]> => readTexts(".cs-palette-combobox .cs-dropdown-field");
		await pressEditCallout("Tip");
		const before = await readColor();
		await pickColor("Pink");
		await eventually(readColor, ["Pink"]);
		await press($(`aria/${text("editor.resetColors")}`));
		await eventually(readColor, before);
		await cancelCallout();
		await leavePage();
		await openPage(text("settings.myCalloutTypes"));
	});

	it("keeps what Obsidian gave a built-in callout: its name and IDs", async () => {
		await leavePage();
		await openPage(text("settings.builtInCallouts"));
		await pressEditCallout("Tip");
		assert.equal(
			await $(rowCalled(text("editor.displayName")))
				.$("input")
				.isEnabled(),
			false,
		);
		assert.deepEqual(await readTexts(".cs-tag-chip:has(.cs-tag-chip-remove)"), []);
		await addId("pro tip");
		await eventually(readIds, ["tip", "hint", "important", "pro tip"]);
		await press($(`aria/${text("settings.resetAction")}: ${text("editor.calloutIds")}`));
		await eventually(readIds, ["tip", "hint", "important"]);
		await cancelCallout();
		await dismissNotices();
	});

	it("saved in the notes what it said", async () => {
		await closeSettings();
		await eventually(readDrawing, [
			"<heading quiet: Q>",
			"A <inline quiet: Quiet>",
			"<block quiet: Q>",
			"<block other: An ID of Mine>",
		]);
	});

	it("still shows a preview in an Obsidian whose editor it cannot use", async () => {
		await browser.reloadObsidian();
		await browser.executeObsidian(({ app }) => {
			const { embedRegistry } = app as unknown as { embedRegistry: { embedByExtension: { md?: unknown } } };
			delete embedRegistry.embedByExtension.md;
		});
		await openSettings();
		await openPage(text("settings.myCalloutTypes"));
		// Without the emoji before a name.
		const readTitles = async (): Promise<string[]> =>
			(await readTexts(`${PREVIEW} :is(.callout-title-inner, .cs-heading-title, .cs-inline-callout)`)).map(
				(title) => title.split("\n").at(-1)!,
			);
		await pressEditCallout("Mine");
		await eventually(readTitles, ["Mine", "Mine", "Mine"]);
		await typeName("Plain");
		await eventually(readTitles, ["Plain", "Plain", "Plain"]);
		await cancelCallout();
	});
});
