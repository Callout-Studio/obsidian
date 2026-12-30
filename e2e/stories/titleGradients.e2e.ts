/**
 * e2e/stories/titleGradients.e2e.ts — a title whose color runs from one to another. On the
 * screen it is one gradient over all of the title. For print each letter gets a color of its
 * own, and those are what is read here: Export to PDF has a story that looks at the paper.
 */
import { browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { openNote } from "../support/notes";
import { drawIn } from "../support/themes";
import { eventually, eventuallyEach, story } from "../support/story";

const GRADIENT = {
	angleDeg: 90,
	toColorLight: "#ffd0d0",
	toColorDark: "#502020",
	textGradient: true,
	textToColorLight: "#ff0000",
	textToColorDark: "#ffffff",
};
/** The colors of the first letter, of the one in the middle, and of the last, in light. */
const [START, MIDDLE, END] = ["#0000ff", "#800080", "#ff0000"];

let titles = 0;
/** The letters of the title in the open note, each with its color. */
const readLetters = (): Promise<string> =>
	browser.execute(() =>
		Array.from(document.querySelectorAll<HTMLElement>(".markdown-reading-view .cs-grad-ch"))
			.map((letter) => `${letter.textContent} ${letter.style.getPropertyValue("--cs-gch")}`)
			.join("\n"),
	);

/** Open a note with only `markdown` in it. */
async function open(markdown: string): Promise<() => Promise<string>> {
	await openNote(`Title ${++titles}.md`, markdown, "reading");
	return readLetters;
}

const letters = (...pairs: [letter: string, color: string][]): string => pairs.map((pair) => pair.join(" ")).join("\n");

const LETTERS = {
	"> [!sweep] A-Z": letters(["A", START], ["-", MIDDLE], ["Z", END]),
	"## [!sweep] A-Z": letters(["A", START], ["-", MIDDLE], ["Z", END]),
	"[!sweep]{A-Z}": letters(["A", START], ["-", MIDDLE], ["Z", END]),
	// From the side the text starts at.
	"> [!sweep] א-ת": letters(["א", END], ["-", MIDDLE], ["ת", START]),
	// One letter, for a reader: a family, a skin tone, an accent that is a character of its own.
	"> [!sweep] 👨‍👩‍👧 👍🏽": letters(["👨‍👩‍👧", START], [" ", MIDDLE], ["👍🏽", END]),
	"> [!sweep] e\u0301-n\u0303": letters(["e\u0301", START], ["-", MIDDLE], ["n\u0303", END]),
	// Through bold and code, and not into a callout that has colors of its own.
	"> [!sweep] **A**`-`Z": letters(["A", START], ["-", MIDDLE], ["Z", END]),
	"## [!sweep] A [!tip]{no} Z": letters(["A", START], [" ", "#5500aa"], [" ", "#aa0055"], ["Z", END]),
	"> [!sweep] A": letters(["A", MIDDLE]),
	"> [!tip] A": "",
};

story("A title with a gradient", () => {
	before(async () => {
		await closeWelcome();
		await addCallouts({
			...ownCallout("sweep", "Sweep"),
			colorLight: START,
			colorDark: "#000000",
			bgGradient: GRADIENT,
		});
	});

	it("gives every letter its color for print", () => eventuallyEach(LETTERS, open));

	it("draws a callout inside a title that has a gradient", async () => {
		await open("## [!sweep] A [!tip]{no} Z");
		await eventually(
			() =>
				browser.execute(() => document.querySelector(".markdown-reading-view .cs-heading-title")!.textContent),
			"A no Z",
		);
	});

	it("follows dark and light", async () => {
		const [light, dark] = [
			[START, MIDDLE, END],
			["#000000", "#808080", "#ffffff"],
		].map(([first, middle, last]) => letters(["A", first!], ["-", middle!], ["Z", last!]));
		await open("> [!sweep] A-Z\n\n## [!sweep] A-Z\n\n[!sweep]{A-Z}");
		await drawIn("dark");
		await eventually(readLetters, `${dark}\n${dark}\n${dark}`);
		await drawIn("light");
		await eventually(readLetters, `${light}\n${light}\n${light}`);
	});

	it("leaves the title whole when the gradient goes", async () => {
		await changeCallout("sweep", { bgGradient: { ...GRADIENT, textGradient: false } });
		await eventually(readLetters, "");
		const pieces = await browser.execute(
			() => document.querySelector(".markdown-reading-view .callout-title-inner")!.childNodes.length,
		);
		assert.equal(pieces, 1);
	});
});
