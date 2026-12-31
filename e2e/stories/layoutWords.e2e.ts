/**
 * e2e/stories/layoutWords.e2e.ts — `hide-title`, `hide-icon` and `end-icon`: where the
 * icon, the title and the fold arrow of a callout are when its metadata says so.
 *
 * They are drawn by CSS alone, on top of what Obsidian does by itself, and Obsidian
 * changed that in 1.16: only a real one, old and new, can say whether nothing is left of
 * an indent. In the tables, a row is a callout and beside it what is seen of it; the signs
 * are explained in e2e/support/layout.ts.
 */
import { browser } from "@wdio/globals";
import { obsidianPage } from "wdio-obsidian-service";
import type { PluginSettings } from "../../src/types";
import { addCallouts, ownCallout } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { openCallouts, readLayouts } from "../support/layout";
import { inNote, type NoteView, setFoldHeading } from "../support/notes";
import { eventually, isOlderThan, isPhone, press, story } from "../support/story";
import { setSnippet } from "../support/themes";

type Table = Record<string, string>;

const BLOCK: Table = {
	"done|hide-title": "◆ Text",
	"done|hide-icon": "Title / Text",
	"done|end-icon": "Title → ◆ / Text",
	"done|hide-title hide-icon": "Text",
	"done|hide-title|end-icon": "Text → ◆",
	// The words stand with others, and the case does not matter.
	"done|pink HIDE-ICON": "Title / Text",
};

const CLOSED: Table = {
	"todo|hide-title": "◆ Text… → ›",
	"todo|hide-icon": "Title ›",
	"todo|end-icon": "Title › → ◆",
	"todo|hide-title hide-icon": "Text… → ›",
	"todo|hide-title end-icon": "Text… → › ◆",
};

const OPEN: Table = {
	"todo|hide-title": "◆ Text → ⌄",
	"todo|hide-icon": "Title ⌄ / Text",
	"todo|end-icon": "Title ⌄ → ◆ / Text",
	"todo|hide-title hide-icon": "Text → ⌄",
	"todo|hide-title end-icon": "Text → ⌄ ◆",
};

/** In Live Preview, where the fold arrow is the plugin's own. */
const HEADING: Table = {
	"tip|hide-title": "◆ ⌄",
	"tip|hide-icon": "Title ⌄",
	"tip|end-icon": "Title ⌄ → ◆",
	"tip|hide-title hide-icon": "Title ⌄",
	"tip|hide-title end-icon": "·⌄ ◆",
};

/** In Reading view Obsidian's own arrow is before the bar. */
const HEADING_READ: Table = {
	"tip|hide-title": "◆",
	"tip|hide-icon": "Title",
	"tip|end-icon": "Title → ◆",
	"tip|hide-title hide-icon": "Title",
	"tip|hide-title end-icon": "·◆",
};

/** The same with no title of its own: the callout's name is there instead. */
const named = (table: Table): Table =>
	Object.fromEntries(Object.entries(table).map(([word, drawn]) => [word, drawn.replace("Title", "Tip")]));

const INLINE: Table = {
	"bug|hide-title": "◆",
	"bug|hide-icon": "Bug",
	"bug|end-icon": "Bug ◆",
	"bug|hide-title hide-icon": "Bug",
	"bug|hide-title end-icon": "◆",
};

const VIEWS: NoteView[] = ["reading", "live preview"];

/** Open every callout of `table`, written by `write`, in both views, and read where its parts are. */
async function expectLayouts(table: Table, write: (word: string) => string, views = VIEWS): Promise<void> {
	for (const view of views) {
		await openCallouts(Object.keys(table).map(write), view);
		await eventually(readLayouts, table);
	}
}

const block = (word: string): string => `> [!${word}] Title\n> Text`;
const closed = (word: string): string => `> [!${word}]- Title\n> Text\n>\n> More`;
const open = (word: string): string => `> [!${word}]+ Title\n> Text\n>\n> More`;

/** **Align content with title**: on, off, or up to Obsidian. */
async function alignContent(aligned: boolean | null): Promise<void> {
	await browser.executeObsidian(({ plugins }, wanted) => {
		const { settings } = plugins.calloutStudio as unknown as { settings: PluginSettings };
		settings.globalStyle.alignContentWithTitle = wanted === true;
		settings.blockStyleChosen.alignContentWithTitle = wanted === false;
		plugins.calloutStudio.refreshCallouts();
	}, aligned);
}

const PICTURE =
	"<svg xmlns='http://www.w3.org/2000/svg' width='48' height='24' viewBox='0 0 48 24'><rect width='48' height='24' fill='red'/></svg>";

/** A picture of the user's own, twice as wide as it is high. */
async function addWidePicture(): Promise<void> {
	await browser.executeObsidian(({ plugins }, svg) => {
		const about = { id: "wide", name: "wide.svg", format: "svg", width: 48, height: 24 } as const;
		plugins.calloutStudio.registry.setUserImages([{ ...about, svg, monochrome: false, rev: 1, addedAt: 1 }]);
	}, PICTURE);
}

const readTooltips = (): Promise<string[]> =>
	browser.execute(() =>
		Array.from(document.querySelectorAll(".tooltip")).map((tooltip) => tooltip.textContent ?? ""),
	);

story("The words that lay out a callout", () => {
	before(async () => {
		await closeWelcome();
		await setFoldHeading(true);
	});

	it("moves or hides a part of a block callout", () => expectLayouts(BLOCK, block));

	it("leaves no indent, wherever the text of a callout is placed", async () => {
		for (const aligned of [true, false, null]) {
			await alignContent(aligned);
			await expectLayouts(BLOCK, block);
		}
	});

	it("shows the first line of a closed callout, and all of an open one", async () => {
		await expectLayouts(CLOSED, closed);
		await expectLayouts(OPEN, open);
	});

	it("keeps the title where there is no line of text to show instead", async () => {
		const contents: Record<string, string> = {
			"quote|hide-title a": "",
			"quote|hide-title b": "| a | b |\n> |---|---|\n> | 1 | 2 |",
			"quote|hide-title c": "```js\n> code\n> ```",
			"quote|hide-title d": "$$\n> x^2\n> $$",
			"quote|hide-title e": "![[picture.svg]]",
		};
		await obsidianPage.write("picture.svg", PICTURE);
		await expectLayouts(
			Object.fromEntries(Object.keys(contents).map((word) => [word, contents[word] ? "◆ Title ›" : "◆ Title"])),
			(word) => `> [!${word}]- Title${contents[word] ? `\n> ${contents[word]}` : ""}`,
		);
	});

	it("shows the first item of a list, without its mark", async () => {
		await expectLayouts(
			{
				"quote|hide-title a": "◆ One… → ›",
				"quote|hide-title b": "◆ Task… → ›",
				"quote|hide-title c": "◆ First… → ›",
			},
			(word) =>
				`> [!${word}]- Title\n> ${{ a: "- One\n> - Two", b: "- [ ] Task\n> - [ ] Other", c: "1. First\n> 2. Second" }[word.at(-1)!]}`,
		);
	});

	it("opens a callout without a title by its icon and its arrow, and edits it by its text", async () => {
		await openCallouts([closed("todo|hide-title")], "live preview");
		for (const part of [".callout-icon", ".callout-fold"]) {
			await press(inNote(part));
			await eventually(readLayouts, { "todo|hide-title": OPEN["todo|hide-title"]! });
			await press(inNote(part));
			await eventually(readLayouts, { "todo|hide-title": CLOSED["todo|hide-title"]! });
		}
		await press(inNote(".callout-content p:first-child"));
		// Its source is there instead, with the cursor in it.
		await eventually(readLayouts, {});
	});

	it("moves or hides a part of a heading callout, with a title and without one", async () => {
		for (const [write, table] of [
			[(word: string) => `## [!${word}] Title`, (rows: Table) => rows],
			[(word: string) => `## [!${word}]`, named],
		] as const) {
			await expectLayouts(table(HEADING), write, ["live preview"]);
			await expectLayouts(table(HEADING_READ), write, ["reading"]);
		}
	});

	it("moves or hides a part of an inline callout, also the text in its braces", async () => {
		await expectLayouts(INLINE, (word) => `So [!${word}] it is`);
		await expectLayouts(
			Object.fromEntries(Object.entries(INLINE).map(([word, drawn]) => [word, drawn.replace("Bug", "very")])),
			(word) => `So [!${word}]{very **odd**} it is`,
		);
	});

	it("does the same for a callout with a picture, an emoji, or no icon", async () => {
		await addWidePicture();
		await addCallouts(
			ownCallout("pin", "Pin"),
			{ ...ownCallout("wide", "Wide"), icon: { type: "image", value: "wide" } },
			{ ...ownCallout("bare", "Bare"), hideIcon: true },
		);
		for (const id of ["pin", "wide"]) {
			const own = (table: Table): Table =>
				Object.fromEntries(Object.entries(table).map(([word, drawn]) => [word.replace(/^\w+/, id), drawn]));
			await expectLayouts(own(BLOCK), block);
			await expectLayouts(own(CLOSED), closed);
		}
		await expectLayouts({ "bare|hide-title": "Text", "bare|end-icon": "Title / Text" }, block);
		await expectLayouts({ "bare|hide-title": "Bare", "bare|end-icon": "Bare" }, (word) => `So [!${word}] it is`);
		await expectLayouts({ "bare|hide-title": "Title", "bare|end-icon": "Title" }, (word) => `## [!${word}] Title`, [
			"reading",
		]);
	});

	it("turns a callout around that is read from the right", async () => {
		const hebrew = (table: Table): Table =>
			Object.fromEntries(
				Object.entries(table).map(([word, drawn]) => [
					word,
					drawn.replace("Title", "כותרת").replace("Text", "תוכן"),
				]),
			);
		await expectLayouts(hebrew(BLOCK), (word) => `> [!${word}] כותרת\n> תוכן`);
		await expectLayouts(hebrew(CLOSED), (word) => `> [!${word}]- כותרת\n> תוכן\n>\n> עוד`);
		// Without a title of its own, its name is English and only the text says which way.
		await expectLayouts(
			{ "done|hide-title": "◆ תוכן", "done|hide-title end-icon": "תוכן → ◆" },
			(word) => `> [!${word}]\n> תוכן`,
		);
	});

	it("leaves a callout inside another one as it is", async () => {
		await openCallouts(["> [!done|hide-icon] Title\n> Text\n>\n> > [!example] Inner\n> > Words"], "reading");
		const inner = isOlderThan("1.16.0") ? "◆ Inner / Words" : "◆ Inner / ·Words";
		await eventually(readLayouts, { "done|hide-icon": "Title / Text", example: inner });
	});

	it("shows the hidden title over the icon", async () => {
		// A phone has no mouse to point with.
		if (await isPhone()) return;
		await openCallouts(
			[block("done|hide-title"), "## [!tip|hide-title] A **bold** one", "So [!bug|hide-title]{very odd} it is"],
			"live preview",
		);
		const away = inNote(".cm-content > :first-child");
		// To an older Obsidian a mouse that moved once may still be a finger.
		for (const xOffset of [0, 10, 20]) await away.moveTo({ xOffset });
		for (const [icon, title] of [
			[".callout-icon", "Title"],
			[".cs-heading-token", "A bold one"],
			[".cs-inline-callout", "very odd"],
		] as const) {
			await inNote(icon).moveTo();
			await eventually(readTooltips, [title]);
			await away.moveTo();
			await eventually(readTooltips, []);
		}
	});

	it("keeps the room that a theme gives the title and the text, and not the callout", async () => {
		const css = ".callout { --callout-padding: 0; --callout-title-padding: 8px; --callout-content-padding: 8px; }";
		await setSnippet("padded", css, true);
		await expectLayouts(
			{
				"done|hide-icon": "·Title / ·Text",
				"done|end-icon": "·Title → ◆ / ·Text",
				"done|hide-title": "·◆ Text",
				"done|hide-title hide-icon": "·Text",
			},
			block,
		);
		await expectLayouts({ "todo|hide-title": "·◆ Text… → ›" }, closed);
		await setSnippet("padded", css, false);
	});

	it("leaves a word to the user's own CSS that styles it", async () => {
		const css = '.callout[data-callout-metadata~="end-icon"] { opacity: 0.9; }';
		await setSnippet("mine", css, true);
		const inPlace = isOlderThan("1.16.0") ? "◆ Title / Text" : "◆ Title / ·Text";
		await expectLayouts({ "done|end-icon": inPlace, "done|hide-icon": "Title / Text" }, block);
		await setSnippet("mine", css, false);
		await expectLayouts({ "done|end-icon": "Title → ◆ / Text" }, block);
	});
});
