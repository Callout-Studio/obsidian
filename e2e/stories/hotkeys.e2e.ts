/**
 * e2e/stories/hotkeys.e2e.ts — the shortcuts of the plugin's commands: set on
 * Obsidian's Hotkeys page, shown on ours, and kept while the command changes.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { platform } from "node:process";
import { Key } from "webdriverio";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { fillCommand, pressAddCommand, pressEditCommand, saveCommand } from "../support/commandEditor";
import { closeWelcome } from "../support/firstLaunch";
import { readSource, readWriting, writeAt } from "../support/notes";
import {
	closeSettings,
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	pressSwitch,
	readInRow,
	rowCalled,
} from "../support/settingsScreen";
import type { StoredHotkey as Hotkey } from "../../src/types";
import { eventually, press, readTexts, story, text } from "../support/story";

const NAME = "Wrap in Library Voice block callout";
const RENAMED = "Wrap in Whisper block callout";
const UNWRAP = text("cmd.calloutUnwrap");
const CHORD = [Key.Ctrl, Key.Shift, "k"];
/** How CHORD is written, and then the shortcut of {@link UNWRAP}. */
const [CHORD_SHOWN, UNWRAP_SHOWN] =
	platform === "darwin" ? ["⌘ ⇧ K", "⌘ ⇧ Y"] : ["Ctrl + Shift + K", "Ctrl + Shift + Y"];

/** Shortcuts of every shape. Ours have to look like Obsidian's own. */
const SHAPES: Hotkey[] = [
	{ modifiers: ["Shift", "Mod"], key: "K" },
	{ modifiers: ["Ctrl", "Alt"], key: "ArrowLeft" },
	{ modifiers: ["Meta"], key: "PageUp" },
	{ modifiers: ["Shift", "Alt", "Meta", "Ctrl"], key: "ArrowDown" },
	{ modifiers: ["Mod"], key: " " },
	{ modifiers: [], key: "F5" },
	{ modifiers: ["Alt"], key: "\\" },
	{ modifiers: ["Alt"], key: "é" },
	{ modifiers: ["Alt"], key: "˚", code: "KeyK" },
	{ modifiers: ["Alt"], key: "7", code: "Numpad7" },
	{ modifiers: ["Mod"], key: "Enter" },
];

const openCommands = async (): Promise<void> => {
	await openSettings();
	await openPage(text("commandBuilder.title"));
};

/** The shortcuts beside the command called `name`, on the page that is open. */
const readShortcuts = (name: string) => (): Promise<string[]> => readInRow(name, ".setting-hotkey");

/** Press ⊕ beside the command, and wait for Obsidian's page, with this command alone. */
async function openHotkeysOf(name: string): Promise<void> {
	await press($(rowCalled(name)).$(".mod-hotkeys"));
	await eventually(() => readTexts(".vertical-tab-content .setting-item-name"), [`Callout Studio: ${name}`]);
}

const readObsidianShortcuts = (name: string): (() => Promise<string[]>) => readShortcuts(`Callout Studio: ${name}`);

/** The chord in a note: it does what the command does. */
async function chordWraps(title: string): Promise<void> {
	await writeAt("Some ‸text");
	await browser.keys(CHORD);
	await eventually(readWriting, `> [!quiet] ${title}‸\n> Some text`);
}

story(
	"Shortcuts",
	() => {
		it("is set on Obsidian's page, which ⊕ opens on the command", async () => {
			await closeWelcome();
			await addCallouts(ownCallout("quiet", "Library Voice"));
			await openCommands();
			await pressAddCommand();
			await fillCommand({ callout: "Library Voice" });
			await saveCommand();
			await eventually(readShortcuts(NAME), [text("commandBuilder.hotkeyBlank")]);
			await openHotkeysOf(NAME);
			await press($(".setting-add-hotkey-button"));
			await browser.keys(CHORD);
			await eventually(readObsidianShortcuts(NAME), [CHORD_SHOWN]);
			await openCommands();
			await eventually(readShortcuts(NAME), [CHORD_SHOWN]);
			await closeSettings();
			await chordWraps("Library Voice");
		});

		it("stays when the callout has a new name, and when the command is changed", async () => {
			await changeCallout("quiet", { displayName: "Whisper" });
			await chordWraps("Whisper");
			await openCommands();
			await pressEditCommand(RENAMED);
			await fillCommand({ fold: "Collapsed" });
			await saveCommand();
			await closeSettings();
			await writeAt("Some ‸text");
			await browser.keys(CHORD);
			await eventually(readWriting, "> [!quiet]- Whisper‸\n> Some text");
		});

		it("still works after Obsidian starts again", async () => {
			await browser.reloadObsidian();
			await writeAt("Some ‸text");
			await browser.keys(CHORD);
			await eventually(readWriting, "> [!quiet]- Whisper‸\n> Some text");
		});

		it("comes back with a built-in command that was switched off", async () => {
			await bind("callout-unwrap", [{ modifiers: ["Mod", "Shift"], key: "Y" }]);
			await openCommands();
			await eventually(readShortcuts(UNWRAP), [UNWRAP_SHOWN]);
			await pressSwitch(UNWRAP);
			await eventually(readShortcuts(UNWRAP), []);
			await inMainWindow(async () => {
				await writeAt("> [!tip] text‸");
				await browser.keys([Key.Ctrl, Key.Shift, "y"]);
				assert.equal(await readSource(), "> [!tip] text");
			});
			await pressSwitch(UNWRAP);
			await eventually(readShortcuts(UNWRAP), [UNWRAP_SHOWN]);
			await closeSettings();
			await browser.keys([Key.Ctrl, Key.Shift, "y"]);
			await eventually(readSource, "text");
		});

		it("looks like Obsidian's own, whatever the keys are", async () => {
			await bind("callout-unwrap", SHAPES);
			await openCommands();
			const ours = await readShortcuts(UNWRAP)();
			assert.equal(ours.length, SHAPES.length);
			await openHotkeysOf(UNWRAP);
			await eventually(readObsidianShortcuts(UNWRAP), ours);
		});

		it("shows none when the user took them all away", async () => {
			await inMainWindow(() => bind("callout-unwrap", []));
			await openCommands();
			await eventually(readShortcuts(UNWRAP), [text("commandBuilder.hotkeyBlank")]);
			await leavePage();
		});
	},
	{ only: "computer" },
);

/** Give a built-in command these shortcuts, as Obsidian's Hotkeys page saves them. */
async function bind(command: string, hotkeys: Hotkey[]): Promise<void> {
	await browser.executeObsidian(
		async ({ app }, id, bound) => {
			const { hotkeyManager } = app as unknown as {
				hotkeyManager: { setHotkeys(id: string, hotkeys: Hotkey[]): void; save(): Promise<void> };
			};
			hotkeyManager.setHotkeys(`callout-studio:${id}`, bound);
			await hotkeyManager.save();
		},
		command,
		hotkeys,
	);
}
