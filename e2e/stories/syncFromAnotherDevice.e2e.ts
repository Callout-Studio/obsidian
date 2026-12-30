/**
 * e2e/stories/syncFromAnotherDevice.e2e.ts — a sync service brings the settings file of
 * another device while Obsidian is open. Everything on the screen follows it, and work
 * that was done here at the same time stays.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, ownCallout } from "../support/callouts";
import { pressEditCallout, pressSaveCallout, readName, saveCallout, typeName } from "../support/calloutEditor";
import { deleteConfigFile, listConfigFolder, readConfigFile, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { readDrawing } from "../support/drawing";
import { inNote, openNote } from "../support/notes";
import { DATA_FILE, takeToOtherDevice } from "../support/otherDevice";
import { closeSettings, inMainWindow, openPage, openSettings, readList } from "../support/settingsScreen";
import { eventually, press, readTexts, story, text } from "../support/story";

const BANNER_TITLE = ".cs-readonly-banner-title";

const readColor = (): Promise<string> =>
	inNote(".callout-title")
		.getCSSProperty("color")
		.then(({ value }) => value!);
const readRows = async (): Promise<string[]> => (await readList()).shown;
const readNames = async (): Promise<string[]> => {
	const { callouts } = JSON.parse((await readConfigFile(DATA_FILE)) ?? '{"callouts": []}') as {
		callouts: { displayName: string }[];
	};
	return callouts.map(({ displayName }) => displayName).sort();
};

story(
	"Settings that come from another device",
	() => {
		it("draws the open note as the other device drew it", async () => {
			await closeWelcome();
			await addCallouts(ownCallout("recipe", "Recipe"));
			await eventually(readNames, ["Recipe"]);
			await openNote("Shared.md", "> [!recipe]\n> text\n\n[!idea]{pill}", "reading");
			await eventually(readDrawing, ["<block recipe: Recipe> text", "<inline idea?: pill>"]);
			const before = await readColor();
			const write = await takeToOtherDevice();
			await writeConfigFile(
				DATA_FILE,
				write(({ callouts }) => {
					Object.assign(callouts[0]!, { displayName: "Dish", colorLight: "#cc0044", colorDark: "#cc0044" });
					callouts.push(ownCallout("idea", "Idea"));
				}),
			);
			await eventually(readDrawing, ["<block recipe: Recipe> text", "<inline idea: pill>"]);
			await eventually(async () => (await readColor()) !== before, true);
		});

		it("shows its callouts in the open list, and takes away the one it deleted", async () => {
			await openSettings();
			await openPage(text("settings.myCalloutTypes"));
			await eventually(readRows, ["Dish", "Idea"]);
			const write = await takeToOtherDevice();
			await writeConfigFile(
				DATA_FILE,
				write((settings) => {
					settings.callouts = settings.callouts.filter(({ id }) => id !== "idea");
				}),
			);
			await eventually(readRows, ["Dish"]);
		});

		it("keeps what was done here while the other device was away", async () => {
			const write = await takeToOtherDevice();
			await inMainWindow(() => addCallouts(ownCallout("here", "Here")));
			await eventually(readNames, ["Dish", "Here"]);
			await writeConfigFile(
				DATA_FILE,
				write(({ callouts }) => callouts.push(ownCallout("there", "There"))),
			);
			await eventually(readNames, ["Dish", "Here", "There"]);
			await eventually(async () => (await readRows()).sort(), ["Dish", "Here", "There"]);
		});

		it("keeps the draft of a callout that is being edited, and then has both changes", async () => {
			const write = await takeToOtherDevice();
			await pressEditCallout("Here");
			await typeName("Mine");
			await writeConfigFile(
				DATA_FILE,
				write(({ callouts }) => callouts.push(ownCallout("later", "Later"))),
			);
			await browser.pause(1500);
			await pressSaveCallout();
			await eventually(() => readTexts(BANNER_TITLE), [text("saveStatus.titleFailed")]);
			await press($(".callout-studio-editor-modal").$(`button=${text("saveStatus.tryAgain")}`));
			await eventually(
				async () => (await readTexts(BANNER_TITLE)).includes(text("saveStatus.titleFailed")),
				false,
			);
			assert.equal(await readName(), "Mine");
			await saveCallout();
			await eventually(readNames, ["Dish", "Later", "Mine", "There"]);
			await eventually(async () => (await readRows()).sort(), ["Dish", "Later", "Mine", "There"]);
		});

		it("does not answer a file with a file, which would go on forever", async () => {
			const write = await takeToOtherDevice();
			const theirs = write(({ callouts }) => callouts.push(ownCallout("last", "Last")));
			await writeConfigFile(DATA_FILE, theirs);
			await eventually(async () => (await readRows()).includes("Last"), true);
			await browser.pause(1500);
			assert.equal(await readConfigFile(DATA_FILE), theirs);
		});

		it("joins a conflict copy that was left beside the file, when Obsidian starts", async () => {
			const write = await takeToOtherDevice();
			await writeConfigFile(
				"plugins/callout-studio/data.sync-conflict-20260101-120000-ABCDEFG.json",
				write(({ callouts }) => callouts.push(ownCallout("conflict", "Conflict"))),
			);
			await closeSettings();
			await browser.reloadObsidian();
			await eventually(async () => (await readNames()).includes("Conflict"), true);
		});

		it("shows the callouts and writes nothing while the file has not arrived yet", async () => {
			const file = (await readConfigFile(DATA_FILE))!;
			await closeSettings();
			await deleteConfigFile(DATA_FILE);
			await browser.reloadObsidian();
			await openSettings();
			await eventually(() => readTexts(BANNER_TITLE), [text("saveStatus.titlePaused")]);
			await openPage(text("settings.myCalloutTypes"));
			await eventually(async () => (await readRows()).includes("Dish"), true);
			assert.equal((await listConfigFolder("plugins/callout-studio")).includes("data.json"), false);
			await writeConfigFile(DATA_FILE, file);
			await eventually(() => readTexts(BANNER_TITLE), []);
			await inMainWindow(() => addCallouts(ownCallout("again", "Again")));
			await eventually(async () => (await readNames()).includes("Again"), true);
		});
	},
	{ errors: ["callout save failed", "settings will not be written this session"] },
);
