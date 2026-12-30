/**
 * e2e/stories/calloutRows.e2e.ts — a callout's row in the lists of the settings: what it
 * shows of a long name and of many IDs, and that it follows the width of its window.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, changeCallout, ownCallout, removeCallouts } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { inMainWindow, openPage, openSettings, rowCalled } from "../support/settingsScreen";
import { eventually, isPhone, story, text } from "../support/story";

const LONG_NAME = "A name that is a good deal longer than any row of a list can be, however wide it is "
	.repeat(4)
	.trim();
const IDS = Array.from({ length: 9 }, (_, i) => `another name ${i + 1}`);

interface IdLine {
	/** The IDs that can be seen. */
	shown: string[];
	/** The number beside them, "" when there is none. */
	more: string;
	/** The IDs that the number stands for, as its tooltip lists them. */
	hidden: string[];
	/** Whether everything that is shown is inside of the row, on one line. */
	fits: boolean;
}

/** The line of IDs of the callout called `name`. */
const readIdLine = (name: string): Promise<IdLine> =>
	browser.execute(
		(path) => {
			const found = document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE);
			const line = (found.singleNodeValue as HTMLElement).querySelector(".setting-item-description")!;
			const boxes = Array.from(line.querySelectorAll<HTMLElement>("code"));
			const seen = boxes.filter((box) => getComputedStyle(box).visibility === "visible");
			const more = seen.find((box) => box.textContent!.startsWith("+"));
			const room = line.getBoundingClientRect();
			return {
				shown: seen.filter((box) => box !== more).map((box) => box.textContent!),
				more: more?.textContent ?? "",
				hidden: (more?.getAttribute("aria-label") ?? "").match(/\[![^\]]+\]/g) ?? [],
				fits: seen.every((box) => {
					const { left, right, top, bottom } = box.getBoundingClientRect();
					return (
						left >= room.left - 1 &&
						right <= room.right + 1 &&
						top >= room.top - 1 &&
						bottom <= room.bottom + 1
					);
				}),
			};
		},
		rowCalled(name).replace(".//", "//"),
	);

/** Nothing is cut or lost: every ID is either there, or counted and listed. */
async function checkIdLine(name: string, ids: string[]): Promise<IdLine> {
	const line = await readIdLine(name);
	assert.ok(line.fits, JSON.stringify(line));
	assert.equal(line.more, line.hidden.length > 0 ? `+${line.hidden.length}` : "");
	assert.deepEqual(
		[...line.shown, ...line.hidden],
		ids.map((id) => `[!${id}]`),
	);
	return line;
}

story("A callout's row in the settings", () => {
	before(async () => {
		await closeWelcome();
		await addCallouts(
			ownCallout("few", "Few", ["one more"]),
			ownCallout("many", "Many", IDS),
			ownCallout("long", LONG_NAME),
		);
		await openSettings();
		await openPage(text("settings.myCalloutTypes"));
	});

	it("shows the IDs that fit, and counts the others", async () => {
		await checkIdLine("Few", ["few", "one more"]);
		const { shown, hidden } = await checkIdLine("Many", [...IDS, "many"].sort());
		assert.ok(shown.length > 0 && hidden.length > 0, `${shown.length} are shown, ${hidden.length} are not`);
	});

	it("keeps a long name on one line, inside the row", async () => {
		const [name, row] = await Promise.all([
			$(`.cs-row-name=${LONG_NAME}`).getSize(),
			$(rowCalled(LONG_NAME).replace(".//", "//")).getSize(),
		]);
		assert.ok(name.width < row.width && name.height < 40, JSON.stringify({ name, row }));
	});

	it("follows the window as it gets narrower and wider", async () => {
		if (await isPhone()) return;
		const count = async (width: number): Promise<number> => {
			await browser.execute((to) => window.resizeTo(to, 700), width);
			await browser.waitUntil(async () => Math.abs((await browser.execute(() => innerWidth)) - width) < 30);
			await eventually(async () => (await readIdLine("Many")).fits, true);
			return (await checkIdLine("Many", [...IDS, "many"].sort())).shown.length;
		};
		const [wide, narrow, wideAgain] = [await count(1300), await count(640), await count(1300)];
		assert.ok(narrow < wide, `${narrow} at 640, ${wide} at 1300`);
		assert.equal(wideAgain, wide);
	});

	it("follows a callout that gets fewer IDs", async () => {
		await inMainWindow(() => changeCallout("many", { aliases: ["one"] }));
		await eventually(async () => (await readIdLine("Many")).shown, ["[!many]", "[!one]"]);
		await checkIdLine("Many", ["many", "one"]);
	});

	it("keeps callouts of the same name apart, while they come, change and go", async () => {
		/** The IDs in the rows of the callouts called Twin, a row a line. */
		const readTwins = (): Promise<string[]> =>
			browser.execute(() =>
				Array.from(document.querySelectorAll(".cs-callout-row"))
					.filter((row) => row.querySelector(".cs-row-name")?.textContent === "Twin")
					.map((row) => row.querySelector(".setting-item-description")!.textContent!),
			);
		await inMainWindow(() => addCallouts(...["twin 1", "twin 2", "twin 3"].map((id) => ownCallout(id, "Twin"))));
		await eventually(async () => (await readTwins()).sort(), ["[!twin 1]", "[!twin 2]", "[!twin 3]"]);
		await inMainWindow(() => changeCallout("twin 2", { aliases: ["second"] }));
		await eventually(async () => (await readTwins()).some((ids) => ids.includes("second")), true);
		await inMainWindow(() => removeCallouts("twin 1"));
		await eventually(async () => (await readTwins()).length, 2);
		const [two, three] = (await readTwins()).sort();
		assert.equal(three, "[!twin 3]");
		assert.ok(two!.includes("[!twin 2]") && two!.includes("[!second]"), two);
	});
});
