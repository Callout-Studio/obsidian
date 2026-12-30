/**
 * e2e/stories/versionHistory.e2e.ts — Restore an earlier version: the setups the
 * plugin kept on this device, in the vault's backups, and those a sync service left
 * behind. They are looked into, brought back and deleted.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import type { PluginData } from "../../src/types";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { readSavedCallouts } from "../support/dataFile";
import { listConfigFolder, readConfigFile, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { dismissNotices, noticeSays } from "../support/notices";
import { answerQuestion } from "../support/questions";
import { inMainWindow, leavePage, openPage, openSettings } from "../support/settingsScreen";
import { eventually, press, readTexts, settled, story, text } from "../support/story";

const FOLDER = "plugins/callout-studio";
const DETAILS = ".cs-recovery-details-modal";
/** A name that would be markup if it were not drawn as it is written. */
const NAME = "<b>Recipe</b> רעיון";

/** One version: its name, and what is said about it. */
const readVersions = (): Promise<string[]> =>
	browser.execute(() =>
		Array.from(document.querySelectorAll<HTMLElement>(".cs-recovery-row")).map((row) =>
			[
				row.querySelector(".cs-version-name")?.textContent,
				...Array.from(row.querySelectorAll(".cs-recovery-summary-part")).map((part) => part.textContent),
			].join(" | "),
		),
	);

const differences = (count: number): string => text("recovery.summaryChanges", { count: String(count) });
const callouts = (count: number): string => text("recovery.summaryCallouts", { callouts: String(count) });
const row = (from: number): string => `(//*[contains(@class, "cs-recovery-row ")])[${from}]`;

/** Press a button of the version that is number `place` from the top. */
const pressInVersion = (place: number, button: string): Promise<void> => press($(`${row(place)}${button}`));
const RESTORE = `//*[contains(@class, "cs-recovery-restore-btn")]`;
const DELETE = `//*[contains(@class, "cs-recovery-delete-btn")]`;
const VIEW = `//*[@aria-label="${text("recovery.details.view")}"]`;

const readColor = async (): Promise<string | undefined> => (await inMainWindow(readSavedCallouts))[0]?.colorLight;

async function paintRecipe(color: string): Promise<void> {
	await changeCallout("recipe", { colorLight: color });
	await eventually(async () => (await readSavedCallouts())[0]?.colorLight, color);
}

const openVersions = (): Promise<void> => openPage(text("settings.versionHistory"));

async function reopenVersions(): Promise<void> {
	await leavePage();
	await openVersions();
}

const listCopies = async (): Promise<string[]> =>
	(await listConfigFolder(`${FOLDER}/backups`)).filter((name) => name.startsWith("data-"));

story("Restoring an earlier version", () => {
	it("lists each setup that was saved, the newest first", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", NAME));
		await eventually(async () => (await readSavedCallouts()).length, 1);
		await paintRecipe("#aa0000");
		await paintRecipe("#00aa00");
		await openSettings();
		await openVersions();
		const saved = text("versions.reason.edit");
		await eventually(
			async () => (await readVersions()).slice(0, 3),
			[
				`${saved} | ${text("recovery.same")}`,
				`${saved} | ${callouts(1)} | ${differences(1)}`,
				`${saved} | ${callouts(1)} | ${differences(1)}`,
			],
		);
	});

	it("restores nothing from a version that is the same as now", async () => {
		await pressInVersion(1, RESTORE);
		await noticeSays(text("versions.restoreSame"));
	});

	it("shows what differs, before and after, and draws names as they are written", async () => {
		await pressInVersion(2, VIEW);
		await eventually(() => readTexts(`${DETAILS} .cs-recovery-item-name`), [NAME]);
		assert.deepEqual(await readTexts(`${DETAILS} .cs-recovery-field-label`), [
			text("recovery.details.field.colorLight"),
		]);
		const sides = (await readTexts(`${DETAILS} .cs-recovery-field-row .cs-recovery-side`)).join(" ").toLowerCase();
		assert.ok(sides.includes("#00aa00") && sides.includes("#aa0000"), sides);
	});

	it("folds a section of the comparison away, and back", async () => {
		const toggle = $(`${DETAILS} .cs-recovery-section-toggle`);
		await press(toggle);
		await eventually(() => readTexts(`${DETAILS} .cs-recovery-item-name`), []);
		await press(toggle);
		await eventually(() => readTexts(`${DETAILS} .cs-recovery-item-name`), [NAME]);
		await browser.keys(Key.Escape);
		await $(DETAILS).waitForExist({ reverse: true });
	});

	it("brings a version back after a yes, and keeps the one it replaced", async () => {
		await pressInVersion(2, RESTORE);
		await answerQuestion(text("confirm.cancel"));
		assert.equal(await readColor(), "#00aa00");
		await pressInVersion(2, RESTORE);
		await answerQuestion(text("recovery.restore"));
		await eventually(readColor, "#aa0000");
		await dismissNotices();
		await eventually(
			async () => (await readVersions())[0],
			`${text("versions.reason.restore")} | ${text("recovery.same")}`,
		);
		assert.equal((await listCopies()).length, 1);
		await pressInVersion(2, RESTORE);
		await answerQuestion(text("recovery.restore"));
		await eventually(readColor, "#00aa00");
		await dismissNotices();
	});

	it("deletes a version for good after a yes, with its file", async () => {
		await writeConfigFile(`${FOLDER}/backups/data-2020-01-01T00-00-00-000Z.json`, '{"version": 2, "callouts": []}');
		await reopenVersions();
		await eventually(async () => (await readVersions()).length > 3, true);
		const before = await readVersions();
		await pressInVersion(before.length, DELETE);
		await answerQuestion(text("confirm.cancel"));
		assert.deepEqual(await readVersions(), before);
		await pressInVersion(before.length, DELETE);
		await answerQuestion(text("recovery.delete"));
		await eventually(readVersions, before.slice(0, -1));
		assert.equal(
			(await listCopies()).some((name) => name.includes("2020")),
			false,
		);
		await dismissNotices();
	});

	it("compares all that can be saved, in words and as it was drawn", async () => {
		const picture = {
			id: "img-1",
			name: "dot.svg",
			format: "svg" as const,
			svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg>',
			width: 24,
			height: 24,
			addedAt: 1_700_000_000_000,
			monochrome: false,
			rev: 1,
		};
		await inMainWindow(() =>
			browser.executeObsidian(async ({ plugins }, image) => {
				plugins.calloutStudio.settings.userImages.push(image);
				await plugins.calloutStudio.saveSettings();
			}, picture),
		);
		await eventually(async () => (await readConfigFile(`${FOLDER}/data.json`))!.includes("dot.svg"), true);
		const old = JSON.parse((await readConfigFile(`${FOLDER}/data.json`))!) as PluginData;
		Object.assign(old.callouts[0]!, {
			aliases: ["dish", "meal two"],
			bgColorLight: "#ffeeee",
			bgColorDark: "#220000",
			bgGradient: { toColorLight: "#ff0000", toColorDark: "#880000", angleDeg: 135 },
			icon: { type: "lucide", value: "soup" },
			iconAdjust: { heading: { offsetX: 2, offsetY: -1, size: 1.2 } },
		});
		const { heading, inline } = old.settings.globalStyle;
		heading.borderSides = { top: true, right: false, bottom: true, left: false };
		heading.borderWidth = 3;
		inline.fontScale = 1.3;
		old.settings.inlineCallouts.enabled = false;
		old.settings.userImages[0]!.addedAt = 1_600_000_000_000;
		old.settings.userImages[0]!.svg = picture.svg.replace("M2 2h20v20", "M4 4h16v16");
		await writeConfigFile(`${FOLDER}/backups/data-2020-01-01T00-00-00-000Z.json`, JSON.stringify(old));
		await reopenVersions();
		await pressInVersion((await settled(readVersions)).length, VIEW);

		/** What differs, as "what | now | then". */
		const readFields = (): Promise<string[]> =>
			browser.execute(() =>
				Array.from(document.querySelectorAll(".cs-recovery-field-row")).map((field) =>
					Array.from(field.children)
						.map((cell) => (cell as HTMLElement).innerText.replaceAll(/\s+/g, " ").trim())
						.join(" | "),
				),
			);
		const fields = await settled(readFields);
		const none = text("recovery.details.value.none");
		for (const expected of [
			`${text("recovery.details.field.aliases")} | ${none} | [!dish] [!meal two]`,
			"| No borders | Top, Bottom",
			"| 1× | 1.3×",
			"| Default | Horizontal 2 px · Vertical -1 px · Scale 1.2×",
			"#ffeeee → #ff0000",
			"#220000 → #880000",
		]) {
			assert.ok(
				fields.some((field) => field.includes(expected)),
				`${expected} is not in\n${fields.join("\n")}`,
			);
		}
		// Nothing is shown the way it stands in the file.
		assert.doesNotMatch(fields.join("\n"), /[{}]|undefined|NaN|Invalid Date/);
		assert.equal(fields.filter((field) => field.startsWith(text("recovery.details.field.addedAt"))).length, 1);

		const border = async (side: number): Promise<string> =>
			String(
				(await $$(`${DETAILS} .cs-recovery-heading-preview`)[side]!.getCSSProperty("border-top-width")).value,
			);
		assert.deepEqual([await border(0), await border(1)], ["0px", "3px"]);
		assert.ok((await $(DETAILS).getText()).includes(text("recovery.details.value.roleOff")));
		await browser.keys(Key.Escape);
		await $(DETAILS).waitForExist({ reverse: true });
	});

	it("lists what a sync service left behind, and a copy that cannot be read", async () => {
		const now = (await readConfigFile(`${FOLDER}/data.json`))!;
		await writeConfigFile(`${FOLDER}/data (conflicted copy).json`, now.replaceAll("#00aa00", "#0000aa"));
		await writeConfigFile(`${FOLDER}/data 2.json`, "{ broken");
		await reopenVersions();
		const copy = text("versions.category.syncCopy");
		await eventually(
			async () => (await readVersions()).filter((version) => version.startsWith(copy)).sort(),
			[`${copy} | ${callouts(1)} | ${differences(1)}`, `${copy} | ${text("recovery.unreadable")}`],
		);
		const broken = (await readVersions()).indexOf(`${copy} | ${text("recovery.unreadable")}`) + 1;
		assert.equal(await $(`${row(broken)}${RESTORE}`).isExisting(), false);
		await pressInVersion(broken, VIEW);
		await eventually(
			() => readTexts(`${DETAILS} .cs-recovery-detail-prose`),
			[text("recovery.details.unreadable")],
		);
		await browser.keys(Key.Escape);
		await $(DETAILS).waitForExist({ reverse: true });
		await pressInVersion(broken, DELETE);
		await answerQuestion(text("recovery.delete"));
		await eventually(async () => (await listConfigFolder(FOLDER)).includes("data 2.json"), false);
	});
});
