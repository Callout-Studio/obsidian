/**
 * e2e/stories/livePreview.e2e.ts — a note with callouts while it is edited: a
 * callout shows its source when the cursor is in it, a heading folds, and an open
 * note follows every change to the callouts themselves.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { addCallouts, changeCallout, ownCallout, removeCallouts } from "../support/callouts";
import { readDrawing } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readWriting, setFoldHeading, showNote } from "../support/notes";
import { switchForm } from "../support/pluginSettings";
import { eventually, press, story } from "../support/story";

const NOTE = "Plan.md";
const MARKDOWN = "Top\n\n## [!quiet] Plan\n\nsee [!quiet] and [!quiet]{*my* text} here\n\n### Deep\n\n## End\n";
const HEADING = "<heading quiet: Plan>";
const HEADING_SOURCE = "<heading quiet (no icon): ## [!quiet] Plan>";
const SENTENCE = "see <inline quiet: Library Voice> and <inline quiet: my text> here";

const looksLike = (...lines: string[]): Promise<void> => eventually(readDrawing, lines);

story("A note while it is edited", () => {
	it("shows a callout's source while the cursor is in it", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("quiet", "Library Voice"));
		await openNote(NOTE, MARKDOWN, "live preview");
		await looksLike("Top", HEADING, SENTENCE, "Deep", "End");

		await press($(".cs-inline-callout:not(.cs-inline-has-content)"));
		await looksLike("Top", HEADING, "see [!quiet] and <inline quiet: my text> here", "Deep", "End");
		await press($(".cs-inline-has-content"));
		await looksLike(
			"Top",
			HEADING,
			"see <inline quiet: Library Voice> and [!quiet]{*my* text} here",
			"Deep",
			"End",
		);
	});

	it("shows a heading's source on release of the button, as Obsidian does, and keeps the bar", async () => {
		await browser
			.action("pointer")
			.move({ origin: $(".cs-heading-title") })
			.down()
			.perform(true);
		assert.equal((await readDrawing())[1], HEADING);
		await browser.action("pointer").up().perform();
		await looksLike("Top", HEADING_SOURCE, SENTENCE, "Deep", "End");
		await browser.keys(Key.ArrowUp);
		await looksLike("Top", HEADING, SENTENCE, "Deep", "End");
	});

	it("puts the cursor in the callout's name when its icon in a heading is pressed", async () => {
		await press($(".cs-heading-token"));
		await looksLike("Top", HEADING_SOURCE, SENTENCE, "Deep", "End");
		assert.match(await readWriting(), /## \[!‸quiet\] Plan/);
		await browser.keys(Key.ArrowUp);
		await looksLike("Top", HEADING, SENTENCE, "Deep", "End");
	});

	it("draws a callout that is typed, once the cursor has left it", async () => {
		await browser.keys(Key.ArrowUp);
		await browser.keys(Key.End);
		await browser.keys([..." [!quiet"]);
		await browser.keys("]");
		await looksLike("Top [!quiet]", HEADING, SENTENCE, "Deep", "End");
		await browser.keys([..." now"]);
		await looksLike("Top <inline quiet: Library Voice> now", HEADING, SENTENCE, "Deep", "End");
	});

	it("folds a section with our arrow and with Obsidian's, and both agree", async () => {
		const arrows = (): Promise<string[]> =>
			browser.execute(() =>
				[".cs-fold-arrow.cs-collapsed", ".cs-heading-callout .cm-fold-indicator.is-collapsed"].filter((arrow) =>
					document.querySelector(arrow),
				),
			);
		await press($(".cs-fold-arrow"));
		await looksLike("Top <inline quiet: Library Voice> now", "<heading quiet: Plan…>", "End");
		assert.equal((await arrows()).length, 2);
		await browser.executeObsidianCommand("editor:unfold-all");
		await looksLike("Top <inline quiet: Library Voice> now", HEADING, SENTENCE, "Deep", "End");
		assert.equal((await arrows()).length, 0);
	});

	it("has no arrow of ours when it is switched off, here or in Obsidian", async () => {
		const arrow = $(".cs-fold-arrow");
		await switchForm(["headingCallouts", "showFoldArrow"], false);
		await arrow.waitForExist({ reverse: true });
		await switchForm(["headingCallouts", "showFoldArrow"], true);
		await arrow.waitForExist();
		await setFoldHeading(false);
		await arrow.waitForExist({ reverse: true });
		await setFoldHeading(true);
		await arrow.waitForExist();
	});

	it("shows only text in Source mode, and draws again after it", async () => {
		await browser.executeObsidianCommand("editor:toggle-source");
		await looksLike(...MARKDOWN.replace("Top", "Top [!quiet] now").split(/\n+/).filter(Boolean));
		// The space above a heading callout goes too.
		assert.equal(await $(".cm-content > div:not(.cm-line)").isExisting(), false);
		await browser.executeObsidianCommand("editor:toggle-source");
		await looksLike("Top <inline quiet: Library Voice> now", HEADING, SENTENCE, "Deep", "End");
	});

	for (const view of ["live preview", "reading"] as const) {
		it(`follows a callout that changes: ${view}`, async () => {
			await showNote(NOTE, view);
			const drawn = async (name: string, mark: string, heading = "Plan"): Promise<void> => {
				await eventually(
					async () => (await readDrawing()).slice(1, 3),
					[
						`<heading quiet${mark}: ${heading}>`,
						`see <inline quiet${mark}: ${name}> and <inline quiet${mark}: my text> here`,
					],
				);
			};
			await changeCallout("quiet", { displayName: "Hush" });
			await drawn("Hush", "");
			await changeCallout("quiet", { hideIcon: true });
			await drawn("Hush", " (no icon)");
			await removeCallouts("quiet");
			await drawn("quiet", "?");
			await addCallouts(ownCallout("quiet", "Library Voice"));
			await drawn("Library Voice", "");
		});
	}

	it("shows the source of the callout that is pressed, with others right beside it", async () => {
		const pill = "<inline quiet: Library Voice>";
		await openNote("Side by side.md", "Top\n\n[!quiet][!quiet][!quiet]\n", "live preview");
		await looksLike("Top", pill + pill + pill);
		await press($(".cm-content").$$(".cs-inline-callout")[1]!);
		await looksLike("Top", `${pill}[!quiet]${pill}`);
		assert.match(await readWriting(), /\[!quiet\]\[!‸quiet\]\[!quiet\]/);
		await browser.keys(Key.ArrowUp);
		await looksLike("Top", pill + pill + pill);
	});
});
