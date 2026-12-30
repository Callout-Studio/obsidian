/**
 * e2e/stories/customCommands.e2e.ts — the page Commands and shortcuts: commands the
 * user makes, the built-in ones switched off and on, and what becomes of a command
 * when its callout is renamed, deleted and made again.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, changeCallout, ownCallout, removeCallouts } from "../support/callouts";
import {
	cancelCommand,
	type CommandForm,
	fillCommand,
	pressAddCommand,
	pressEditCommand,
	pressSaveCommand,
	readCommandName,
	readCommandWarning,
	saveCommand,
} from "../support/commandEditor";
import { closeWelcome } from "../support/firstLaunch";
import { readSource, readWriting, undo, writeAt } from "../support/notes";
import { noticeSays } from "../support/notices";
import { readPalette, runFromPalette } from "../support/palette";
import {
	box,
	closeSettings,
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	pressBoxReset,
	pressInBox,
	pressSwitch,
	pressSettingsResult,
	readBox,
	readPageTitle,
	searchAllSettings,
	MAIN_PAGE,
	showOpenedSettings,
} from "../support/settingsScreen";
import { eventually, eventuallyEach, isPhone, press, readTexts, story, text } from "../support/story";
import { cancelCallout, typeName } from "../support/calloutEditor";

const MINE = text("commandBuilder.yourCommands");
const BUILT_IN = text("commandBuilder.builtIn");
const QUIET = ownCallout("quiet", "Library Voice");

/** Each command the user makes, what it is called, and what it does to a text. */
const COMMANDS: { form: CommandForm; name: string; writes: [text: string, result: string] }[] = [
	{
		form: { callout: "Library Voice" },
		name: "Wrap in Library Voice block callout",
		writes: ["Some ‸text", "> [!quiet] Library Voice‸\n> Some text"],
	},
	{
		form: { callout: "Warning", fold: "Collapsed" },
		name: "Wrap in Warning block callout (collapsed)",
		writes: ["‸one\ntwo‸", "> [!warning]- Warning‸\n> one\n> two"],
	},
	{
		form: { callout: "Warning", action: "Insert", fold: "Expanded" },
		name: "Insert Warning block callout (expanded)",
		writes: ["Some ‸text", "Some text\n\n> [!warning]+ Warning\n> ‸"],
	},
	{
		form: { callout: "Library Voice", format: "Heading", level: "H3" },
		name: "Wrap in H3 Library Voice heading callout",
		writes: ["# Some ‸text", "### [!quiet] Some text‸"],
	},
	{
		form: { callout: "Library Voice", format: "Heading", action: "Insert", level: "H1" },
		name: "Insert H1 Library Voice heading callout",
		writes: ["Some ‸text", "Some text\n# [!quiet]‸"],
	},
	{
		form: { callout: "Library Voice", format: "Inline" },
		name: "Wrap in Library Voice inline callout",
		writes: ["Some ‸text‸ here", "Some [!quiet]{text}‸ here"],
	},
	{
		form: { callout: "Library Voice", format: "Inline", action: "Insert" },
		name: "Insert Library Voice inline callout",
		writes: ["Some ‸text", "Some [!quiet] ‸text"],
	},
];
const NAMES = COMMANDS.map(({ name }) => name);

const openCommands = async (): Promise<void> => {
	await openSettings();
	await openPage(text("commandBuilder.title"));
};

/** The user's commands the palette has for a note that is being edited. */
const readOffered = async (): Promise<string[]> => {
	const offered = await readPalette("Callout Studio callout");
	return offered.filter((name) => /^(Wrap in|Insert) .+ (block|heading|inline) callout/.test(name)).sort();
};

story("The user's own commands", () => {
	it("says that there are none yet", async () => {
		await closeWelcome();
		await addCallouts(QUIET);
		await openCommands();
		await eventually(() => box(MINE).$(".mod-empty-state").getText(), text("commandBuilder.empty"));
	});

	it("makes a command of every kind, and names it while it is made", async () => {
		for (const [made, { form, name }] of COMMANDS.entries()) {
			await pressAddCommand();
			await fillCommand(form);
			await eventually(readCommandName, name);
			await saveCommand();
			await eventually(() => readBox(MINE), NAMES.slice(0, made + 1));
		}
	});

	it("does not make the same command twice", async () => {
		await pressAddCommand();
		await fillCommand(COMMANDS[1]!.form);
		await eventually(readCommandWarning, text("commandBuilder.duplicate"));
		await pressSaveCommand();
		await noticeSays(text("commandBuilder.duplicate"));
		await cancelCommand();
		await eventually(() => readBox(MINE), NAMES);
		// The command that is being changed is not a duplicate of itself.
		await pressEditCommand(NAMES[1]!);
		await eventually(readCommandWarning, "");
		await saveCommand();
		await eventually(() => readBox(MINE), NAMES);
	});

	it("does not save a command whose callout was deleted meanwhile", async () => {
		await inMainWindow(() => addCallouts(ownCallout("brief", "Brief")));
		await pressAddCommand();
		await fillCommand({ callout: "Brief" });
		await inMainWindow(() => removeCallouts("brief"));
		await pressSaveCommand();
		await noticeSays(text("commandBuilder.noCalloutChosen"));
		await cancelCommand();
		await eventually(() => readBox(MINE), NAMES);
	});

	it("is found by Obsidian's search over the settings", async () => {
		await leavePage();
		await searchAllSettings("H3 Library Voice");
		await pressSettingsResult("Wrap in H3 Library Voice heading callout");
		await eventually(readPageTitle, text("commandBuilder.title"));
	});

	it("offers them in the palette, and each does what its name says", async () => {
		await closeSettings();
		const results = Object.fromEntries(COMMANDS.map(({ name, writes }) => [name, writes[1]]));
		await eventuallyEach(results, async (name) => {
			await writeAt(COMMANDS.find((command) => command.name === name)!.writes[0]);
			await runFromPalette(name);
			return readWriting;
		});
		await undo();
		await eventually(readSource, "Some text");
	});

	it("follows the callout to a new name and a new ID", async () => {
		await changeCallout("quiet", { displayName: "Whisper" });
		await writeAt("Some ‸text");
		await runFromPalette("Wrap in Whisper block callout");
		await eventually(readWriting, "> [!quiet] Whisper‸\n> Some text");
		const offered = await readOffered();
		assert.deepEqual(
			offered.filter((name) => name.includes("Library Voice")),
			[],
		);
	});

	it("waits while its callout is gone, and works again when it is back", async () => {
		await removeCallouts("quiet");
		await writeAt("text‸");
		assert.deepEqual(await readOffered(), NAMES.filter((name) => name.includes("Warning")).sort());
		await openCommands();
		const waiting = NAMES.filter((name) => name.includes("Library Voice"));
		await eventually(
			() => readTexts(".cs-paused-tag"),
			waiting.map(() => text("commandBuilder.missingTag")),
		);
		// Called by the ID while there is no name, so they are still told apart.
		const names = await readBox(MINE);
		const byId = NAMES.map((name) => name.replace("Library Voice", "quiet"));
		assert.deepEqual(
			names.map((name) => name.split("\n")[0]),
			byId,
		);
		await inMainWindow(() => addCallouts(QUIET));
		await closeSettings();
		await writeAt("text‸");
		assert.deepEqual(await readOffered(), [...NAMES].sort());
	});

	it("is still there after Obsidian starts again", async () => {
		await browser.reloadObsidian();
		await writeAt("Some ‸text");
		assert.deepEqual(await readOffered(), [...NAMES].sort());
		await runFromPalette(NAMES[0]!);
		await eventually(readWriting, "> [!quiet] Library Voice‸\n> Some text");
	});

	it("is deleted, after a question", async () => {
		await openCommands();
		await deleteFirst(text("editor.cancel"));
		await eventually(() => readBox(MINE), NAMES);
		await deleteFirst(text("confirm.ok"));
		await eventually(() => readBox(MINE), NAMES.slice(1));
		await closeSettings();
		await writeAt("text‸");
		assert.deepEqual(await readOffered(), NAMES.slice(1).sort());
	});
});

/** Press the ✕ of the first of Your commands, and `answer` in the question. */
async function deleteFirst(answer: string): Promise<void> {
	await pressInBox(MINE, NAMES[0]!, "Delete");
	await press($(`.modal*=${text("commandBuilder.deleteConfirm")}`).$(`button=${answer}`));
}

story("The built-in commands", () => {
	const WRAP = text("cmd.calloutWrap");

	it("lists the ones this device has", async () => {
		const hasPublish = !(await isPhone());
		await openCommands();
		const names = await readBox(BUILT_IN);
		assert.ok(names.includes(WRAP));
		assert.equal(names.includes(text("web.command")), hasPublish);
	});

	it("takes one out of the palette, and ↺ brings it back", async () => {
		await pressSwitch(WRAP);
		await closeSettings();
		await writeAt("text‸");
		assert.equal((await readPalette("Callout Studio")).includes(WRAP), false);
		await openCommands();
		await pressBoxReset(BUILT_IN);
		await closeSettings();
		await writeAt("text‸");
		assert.equal((await readPalette("Callout Studio")).includes(WRAP), true);
	});

	it("opens the settings, and the window of a new callout", async () => {
		await runFromPalette(text("cmd.openSettings"));
		await showOpenedSettings();
		await eventually(readPageTitle, MAIN_PAGE);
		await closeSettings();
		await runFromPalette(text("cmd.createCallout"));
		await typeName("From the palette");
		await cancelCallout();
	});
});
