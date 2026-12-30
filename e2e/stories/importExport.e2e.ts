/**
 * e2e/stories/importExport.e2e.ts — taking the callouts out of a vault and into
 * one: the backup file, the CSS snippet, what Callout Manager and Admonition
 * saved, and Reset everything in between.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import type { CalloutDefinition } from "../../src/types";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { readSavedCallouts } from "../support/dataFile";
import {
	listConfigFolder,
	pickFile,
	readConfigFile,
	readOfferedFile,
	writeConfigFile,
	type SavedFile,
	dropFile,
} from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { dismissNotices, noticeSays } from "../support/notices";
import { inNote, openNote } from "../support/notes";
import { answerQuestion, tickQuestion } from "../support/questions";
import { closeSettings, inMainWindow, openSettings, pressRowButton } from "../support/settingsScreen";
import { eventually, eventuallyEach, press, readTexts, story, text, typeInto } from "../support/story";

const BACKUPS = "plugins/callout-studio/backups";
const SNIPPET = "snippets/callout-studio-custom.css";
const REPORT = ".callout-studio-import-report-modal";
const CALLOUT_MANAGER = ".callout-studio-cm-import-modal";
const MINE = [ownCallout("recipe", "Recipe", ["food"]), ownCallout("idea", "Idea <b>&</b> רעיון", ["spark"])];

let backup: SavedFile;

async function openImport(from: string): Promise<void> {
	await pressRowButton(text("settings.importTitle"));
	await pressRowButton(text(from));
}

async function openExport(as: string): Promise<void> {
	await pressRowButton(text("settings.exportTitle"));
	await pressRowButton(text(as));
}

const pickBackup = async (contents: string): Promise<void> => {
	await pressRowButton(text("settings.importTitle"));
	await pickFile("backup.json", contents);
};

const readMine = (): Promise<CalloutDefinition[]> => inMainWindow(readSavedCallouts);
const readIds = async (): Promise<string[]> => (await readMine()).map(({ id }) => id).sort();
const countBackups = async (): Promise<number> =>
	(await listConfigFolder(BACKUPS)).filter((name) => name.startsWith("data-")).length;

/** The lines of the report on what is wrong with a file. */
const readReport = (): Promise<string[]> => readTexts(`${REPORT} .cs-import-issue .setting-item-name`);

/** Which of the two ways to import is chosen. */
const readChosen = (): Promise<string[]> =>
	browser.execute(
		(cards) =>
			Array.from(document.querySelectorAll(cards))
				.filter((card) => card.querySelector<HTMLInputElement>("input[type=radio]")?.checked)
				.map((card) => card.querySelector(".cs-option-box-title")?.textContent ?? ""),
		`${CALLOUT_MANAGER} .cs-option-box`,
	);

const copyText = (words: string): Promise<void> =>
	browser.execute((copied) => navigator.clipboard.writeText(copied), words);

async function closeReport(): Promise<void> {
	await press($(REPORT).$(`button=${text("import.btnCancel")}`));
	await $(REPORT).waitForExist({ reverse: true });
}

story("Taking callouts out of a vault and into one", () => {
	it("offers the backup as a file, with every callout and setting", async () => {
		await closeWelcome();
		await addCallouts(...MINE);
		await changeCallout("tip", { colorLight: "#112233" });
		await openSettings();
		backup = await readOfferedFile(() => openExport("export.formatJson"));
		assert.equal(backup.name, "callout-studio-export.json");
		const { callouts } = JSON.parse(backup.contents) as { callouts: CalloutDefinition[] };
		assert.deepEqual(callouts.map(({ id }) => id).sort(), ["idea", "recipe", "tip"]);
	});

	it("writes a CSS snippet, and only again when something changed", async () => {
		await openExport("export.formatCss");
		await noticeSays(text("notice.exportedCssCreated", { path: `.obsidian/${SNIPPET}` }));
		assert.match((await readConfigFile(SNIPPET))!, /recipe/);
		await openExport("export.formatCss");
		await noticeSays(text("notice.exportedCssUnchanged"));
		await inMainWindow(() => changeCallout("recipe", { colorLight: "#cc0044", colorDark: "#cc0044" }));
		await openExport("export.formatCss");
		await noticeSays(text("notice.exportedCssUpdated", { path: `.obsidian/${SNIPPET}` }));
	});

	it("asks before it writes over a snippet that was edited by hand", async () => {
		const ours = (await readConfigFile(SNIPPET))!;
		const edited = `${ours}\n/* mine */\n`;
		await writeConfigFile(SNIPPET, edited);
		await openExport("export.formatCss");
		await answerQuestion(text("confirm.cancel"));
		assert.equal(await readConfigFile(SNIPPET), edited);
		await openExport("export.formatCss");
		await answerQuestion(text("confirm.overwriteSnippetOk"));
		await eventually(() => readConfigFile(SNIPPET), ours);
		await dismissNotices();
	});

	it("draws a callout from the snippet alone, while the plugin is off", async () => {
		await closeSettings();
		await openNote("Snippet.md", "> [!recipe] Recipe\n> text", "reading");
		const readColor = (): Promise<string> =>
			inNote(".callout-title")
				.then((title) => title.getCSSProperty("color"))
				.then(({ value }) => value!);
		await eventually(readColor, await readColor());
		const drawn = await readColor();
		await obsidianPage.disablePlugin("callout-studio");
		await browser.waitUntil(async () => (await readColor()) !== drawn);
		await switchSnippet(true);
		await eventually(readColor, drawn);
		await obsidianPage.enablePlugin("callout-studio");
		await eventually(readColor, drawn);
	});

	it("says so when the exported snippet is on in this vault too", async () => {
		await openSettings();
		await openExport("export.formatCss");
		await noticeSays(text("notice.exportCssEnabled"));
		await inMainWindow(() => switchSnippet(false));
	});

	it("resets everything only after its box is ticked, and keeps a backup", async () => {
		const before = await countBackups();
		await pressRowButton(text("settings.resetAll"));
		await eventually(
			() => readTexts(".cs-reset-inventory li"),
			[
				text("settings.resetItemCallouts", { count: "2" }),
				text("settings.resetItemReferences", { count: "1" }),
				text("settings.resetItemBuiltIns", { count: "1" }),
			],
		);
		await press($(".modal-button-container").$(`button=${text("settings.resetAllButton")}`));
		assert.deepEqual(await readIds(), ["idea", "recipe"]);
		await tickQuestion(text("confirm.acknowledge"));
		await answerQuestion(text("settings.resetAllButton"));
		await noticeSays(text("notice.resetAllDone"));
		await eventually(readIds, []);
		assert.equal(await countBackups(), before + 1);
		await pressRowButton(text("settings.resetAll"));
		await noticeSays(text("settings.resetNothing"));
	});

	it("brings everything back from the backup file, after it said what it adds", async () => {
		await pickBackup(backup.contents);
		await answerQuestion(text("confirm.cancel"));
		assert.deepEqual(await readIds(), []);
		await pickBackup(backup.contents);
		await answerQuestion(text("import.confirmAction"));
		await noticeSays("3");
		await eventually(readIds, ["idea", "recipe"]);
		const again = await readOfferedFile(() => openExport("export.formatJson"));
		assert.deepEqual(JSON.parse(again.contents), JSON.parse(backup.contents));
	});

	it("opens the system's file window once for a double-click", async () => {
		await pressRowButton(text("settings.importTitle"));
		const pick = $(".callout-studio-import-source-modal").$(`button=${text("import.upload")}`);
		await pick.waitForStable();
		await browser.execute(() => {
			const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
			input.dataset.opened = "";
			input.addEventListener("click", (event) => {
				event.preventDefault();
				input.dataset.opened += "once ";
			});
		});
		await pick.doubleClick();
		assert.equal(await $("input[type=file]").getAttribute("data-opened"), "once ");
		await browser.keys(Key.Escape);
		await $(".callout-studio-import-source-modal").waitForExist({ reverse: true });
	});

	it("says what is wrong with a file, and changes nothing", async () => {
		await eventuallyEach(
			{
				"{ not json": [text("import.err.parseFailed")],
				'{"some": "thing"}': [text("import.err.notRecognized")],
				"": [text("import.err.parseFailed")],
				["[".repeat(200) + "]".repeat(200)]: [text("import.err.tooComplex")],
			},
			async (contents) => {
				await pickBackup(contents);
				await $(REPORT).waitForDisplayed();
				const report = await readReport();
				await closeReport();
				return () => Promise.resolve(report);
			},
		);
		assert.deepEqual(await readIds(), ["idea", "recipe"]);
	});

	it("imports what is right in a file, and says what is not", async () => {
		const [good, bad] = [ownCallout("good", "Good"), { ...ownCallout("bad", "Bad"), colorLight: "blue" }];
		await pickBackup(JSON.stringify([bad]));
		await press($(REPORT).$(`button=${text("import.btnImportValid", { count: "0" })}`));
		await noticeSays(text("import.nothingValid"));
		await closeReport();
		await pickBackup(JSON.stringify([good, bad]));
		assert.deepEqual(await readTexts(`${REPORT} .cs-import-issue-field`), ["colorLight"]);
		await press($(REPORT).$(`button=${text("import.btnImportValid", { count: "1" })}`));
		await eventually(readIds, ["good", "idea", "recipe"]);
		await dismissNotices();
	});

	it("imports from Callout Manager: pasted styles, and what is in the vault", async () => {
		await openImport("import.sourceCalloutManager");
		await press($(`${CALLOUT_MANAGER} .mod-cta`));
		await noticeSays(text("import.pasteFirst"));
		await typeInto(
			$(`${CALLOUT_MANAGER} textarea`),
			'.callout[data-callout="pasted"] { --callout-icon: lucide-bean; --callout-color: 255, 31, 31 }',
		);
		await press($(`${CALLOUT_MANAGER} .mod-cta`));
		await noticeSays(text("notice.importedCalloutManager", { created: "1", updated: "0" }));
		await eventually(readIds, ["good", "idea", "pasted", "recipe"]);
		await writeConfigFile(
			"plugins/callout-manager/data.json",
			JSON.stringify({
				callouts: {
					custom: ["managed"],
					settings: {
						managed: [
							{ changes: { icon: "lucide-bean" } },
							{ condition: { colorScheme: "light" }, changes: { color: "255, 31, 31" } },
							{ condition: { colorScheme: "dark" }, changes: { color: "180, 20, 20" } },
						],
					},
				},
			}),
		);
		await openImport("import.sourceCalloutManager");
		await eventually(
			() => readTexts(".cs-import-vault .cs-option-box-desc"),
			[text("import.cmVaultFound", { count: "1" })],
		);
		await press($(`${CALLOUT_MANAGER} .mod-cta`));
		await noticeSays(text("notice.importedCalloutManager", { created: "1", updated: "0" }));
		await eventually(async () => {
			const managed = (await readMine()).find(({ id }) => id === "managed");
			const own = managed?.colorLight !== managed?.colorDark;
			return [managed?.displayName, managed?.icon, own, Boolean(managed?.paletteId)];
		}, ["Managed", { type: "lucide", value: "bean" }, true, true]);
	});

	it("imports what was chosen last: the vault's callouts, or the pasted ones", async () => {
		await openImport("import.sourceCalloutManager");
		await eventually(readChosen, [text("import.cmFromVault")]);
		await press($(`${CALLOUT_MANAGER} .cs-import-manual .cs-option-box-title`));
		await noticeSays(text("import.pasteFirst"));
		assert.deepEqual(await readChosen(), [text("import.cmFromVault")]);
		await copyText('.callout[data-callout="copied"] { --callout-color: 0, 128, 0 }');
		await press($(CALLOUT_MANAGER).$(`button=${text("import.pasteButton")}`));
		await eventually(readChosen, [text("import.cmFromPaste")]);
		await press($(`${CALLOUT_MANAGER} .cs-import-vault .cs-option-radio`));
		await eventually(readChosen, [text("import.cmFromVault")]);
		await browser.keys(Key.ArrowDown);
		await eventually(readChosen, [text("import.cmFromPaste")]);
		await press($(`${CALLOUT_MANAGER} .mod-cta`));
		await noticeSays(text("notice.importedCalloutManager", { created: "1", updated: "0" }));
		await eventually(async () => (await readIds()).includes("copied"), true);
	});

	it("keeps pasted words that cannot be read, to correct them", async () => {
		await openImport("import.sourceCalloutManager");
		const field = $(`${CALLOUT_MANAGER} textarea`);
		await typeInto(field, "no styles here");
		await press($(`${CALLOUT_MANAGER} .mod-cta`));
		await $(REPORT).waitForDisplayed();
		assert.deepEqual(await readReport(), [text("import.err.cmNoBlocksFound")]);
		await closeReport();
		assert.equal(await field.getValue(), "no styles here");
		await press($(CALLOUT_MANAGER).$(`button=${text("import.cmBtnCancel")}`));
		await $(CALLOUT_MANAGER).waitForExist({ reverse: true });
	});

	it("imports from Admonition: a file, and what is in the vault", async () => {
		await openImport("import.sourceAdmonition");
		await pickFile("wrong.json", JSON.stringify([{ type: "wrong", title: "Wrong", color: "1, 2, 3" }]));
		await noticeSays(text("import.fileUploaded", { name: "wrong.json" }));
		// Another file in place of it, dropped this time.
		await dropFile(
			$(".callout-studio-adm-import-modal .cs-option-box-desc"),
			"admonitions.json",
			JSON.stringify([{ type: "from-file", title: "From a file", color: "1, 2, 3" }]),
		);
		await noticeSays(text("import.fileReplaced", { name: "admonitions.json" }));
		await press($(".callout-studio-adm-import-modal .mod-cta"));
		await noticeSays(text("notice.importedAdmonition", { created: "1", updated: "0" }));
		await writeConfigFile(
			"plugins/obsidian-admonition/data.json",
			JSON.stringify({
				userAdmonitions: { "from-file": { type: "from-file", title: "From the vault", color: "4, 5, 6" } },
			}),
		);
		await openImport("import.sourceAdmonition");
		await press($(".callout-studio-adm-import-modal .mod-cta"));
		await noticeSays(text("notice.importedAdmonition", { created: "0", updated: "1" }));
		await eventually(
			async () => (await readMine()).find(({ id }) => id === "from-file")?.displayName,
			"From the vault",
		);
	});
});

/** Turn the exported snippet on or off, as its switch in Appearance does. */
async function switchSnippet(on: boolean): Promise<void> {
	await browser.executeObsidian(async ({ app }, enabled) => {
		const { customCss } = app as unknown as {
			customCss: { readSnippets(): Promise<void>; setCssEnabledStatus(name: string, on: boolean): void };
		};
		await customCss.readSnippets();
		customCss.setCssEnabledStatus("callout-studio-custom", enabled);
	}, on);
}
