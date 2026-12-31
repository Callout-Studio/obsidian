/**
 * e2e/stories/pluginOnOff.e2e.ts — the plugin is switched off and on again while Obsidian
 * runs, as an update does: off, nothing of it is left on the screen, and on, everything is
 * back, once. And with it on, a callout nobody changed looks as Obsidian draws it.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawing } from "../support/drawing";
import { DATA_FILE, readConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readCallouts, showNote } from "../support/notes";
import { isInPalette, readPalette } from "../support/palette";
import { closeSettings, inMainWindow, openSettings } from "../support/settingsScreen";
import { eventually, isOlderThan, readTexts, settled, story, text } from "../support/story";

const PLUGIN = "callout-studio";
const NOTE = "Off.md";
const MARKDOWN = "Top\n\n## [!recipe] Plan\n\nA [!recipe]{pill}.\n\n> [!recipe] Soup\n> Hot\n";
const DRAWN = ["Top", "<heading recipe: Plan>", "A <inline recipe: pill>.", "<block recipe: Soup> Hot"];
const PLAIN = ["Top", "[!recipe] Plan", "A [!recipe]{pill}.", "<block recipe: Soup> Hot"];

/** Obsidian's own callouts with their other names, and one nobody knows: as many as one screen draws. */
const OBSIDIANS_OWN = [
	"note abstract summary tldr info todo tip hint important success",
	"check done question help faq warning caution attention failure fail",
	"missing danger error bug example quote cite unheard-of",
].map((ids) => ids.split(" "));

/** The one thing that is the plugin's for every callout, up to Obsidian 1.15: a little more room after the icon (alignmentCSS.ts). */
const isOurGap = (look: string): boolean => isOlderThan("1.16.0") && look.includes(" .callout-icon margin: ");

/** Everything about the look of each callout in the open note that a person could see, a line for each thing. */
const readLooks = (): Promise<string[]> =>
	browser.execute(() => {
		const PARTS = ["", ".callout-title", ".callout-title-inner", ".callout-icon", ".callout-content"];
		const PROPERTIES =
			"color background-color background-image border-left border-top border-radius padding margin font-weight font-size line-height opacity mix-blend-mode display width height gap";
		return Array.from(document.querySelectorAll(".markdown-preview-view .callout")).flatMap((callout) => {
			const id = callout.getAttribute("data-callout");
			const looks = PARTS.flatMap((part) => {
				const style = getComputedStyle(part ? callout.querySelector(part)! : callout);
				return PROPERTIES.split(" ").map((name) => `${id} ${part} ${name}: ${style.getPropertyValue(name)}`);
			});
			return [...looks, `${id} ${callout.querySelector(".callout-icon svg")?.innerHTML}`];
		});
	});

/** The classes and IDs of the plugin's that are anywhere in the window. */
const readLeftovers = (): Promise<string[]> =>
	browser.execute(() =>
		Array.from(document.querySelectorAll("*"))
			.flatMap((element) => [element.id, ...element.classList])
			.filter((name) => /^cs-|callout-studio/.test(name)),
	);

/** The icon of the note's own kind of callout; Obsidian's pencil when the plugin is off. */
const readIcon = async (): Promise<string | undefined> => (await readCallouts("recipe"))[0]?.icon;

const countRibbon = (): Promise<number> =>
	browser.execute(
		(name) => document.querySelectorAll(`.side-dock-ribbon-action[aria-label="${name}"]`).length,
		text("quickInsert.title"),
	);

story("Switching the plugin off and on", () => {
	it("draws a callout nobody changed as Obsidian itself does", async () => {
		await closeWelcome();
		for (const ids of OBSIDIANS_OWN) {
			await openNote("Own.md", ids.map((id) => `> [!${id}] Title\n> Text`).join("\n\n"), "reading");
			await eventually(async () => $$(".markdown-preview-view .callout").length, ids.length);
			const looks = await settled(readLooks);
			const differences = async (): Promise<string[]> =>
				(await settled(readLooks)).filter((look) => !looks.includes(look) && !isOurGap(look));
			await obsidianPage.disablePlugin(PLUGIN);
			await eventually(differences, []);
			await obsidianPage.enablePlugin(PLUGIN);
			await eventually(differences, []);
		}
	});

	it("leaves nothing on the screen when it goes, in an open note either", async () => {
		await addCallouts(ownCallout("recipe", "Recipe"));
		await eventually(async () => (await readConfigFile(DATA_FILE))?.includes('"recipe"'), true);
		await openNote(NOTE, MARKDOWN, "reading");
		await eventually(readDrawing, DRAWN);
		await browser.executeObsidianCommand(`${PLUGIN}:show-callout-occurrences`);
		await showNote(NOTE, "live preview");
		await eventually(readDrawing, DRAWN);
		await obsidianPage.disablePlugin(PLUGIN);
		await eventually(readDrawing, PLAIN);
		await eventually(readLeftovers, []);
		assert.equal(await isInPalette(text("cmd.calloutWrap")), false);
		await showNote(NOTE, "reading");
		await eventually(readDrawing, PLAIN);
		await eventually(readLeftovers, []);
		await eventually(readIcon, "lucide-pencil");
	});

	it("draws the open note again when it is back", async () => {
		await obsidianPage.enablePlugin(PLUGIN);
		await eventually(readDrawing, DRAWN);
		await eventually(async () => ["#336699", "#88bbee"].includes((await readCallouts("recipe"))[0]!.accent), true);
	});

	it("goes while its settings are open", async () => {
		await openSettings();
		await inMainWindow(() => obsidianPage.disablePlugin(PLUGIN));
		await closeSettings();
		await eventually(readDrawing, PLAIN);
		// Also in the note's other view, which was drawn before and is not on the screen.
		await eventually(readLeftovers, []);
		await showNote(NOTE, "live preview");
		await eventually(readIcon, "lucide-pencil");
		await showNote(NOTE, "reading");
		await obsidianPage.enablePlugin(PLUGIN);
		await eventually(readDrawing, DRAWN);
	});

	it("is there once, however often it went and came", async () => {
		const ribbon = await countRibbon();
		for (let time = 0; time < 4; time++) {
			await obsidianPage.disablePlugin(PLUGIN);
			await obsidianPage.enablePlugin(PLUGIN);
		}
		await eventually(readDrawing, DRAWN);
		assert.equal(await countRibbon(), ribbon);
		await showNote(NOTE, "live preview");
		await eventually(readDrawing, DRAWN);
		assert.equal((await readPalette("callout")).filter((name) => name === text("cmd.calloutWrap")).length, 1);
		assert.equal((await readTexts(".modal")).length, 0);
		await $(".notice").waitForExist({ reverse: true });
	});
});
