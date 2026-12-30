/**
 * e2e/stories/savingPaused.e2e.ts — a settings file that is broken, gone, or from a
 * newer version of the plugin. Nothing is written over it, the callouts stay on the
 * screen, and the settings say how to get saving back.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, ownCallout } from "../support/callouts";
import { DATA_FILE, deleteConfigFile, listConfigFolder, readConfigFile, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { dismissNotices, noticeSays } from "../support/notices";
import { answerQuestion } from "../support/questions";
import {
	chooseFromRowMenu,
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	pageNames,
	pressRowButton,
	showOpenedSettings,
} from "../support/settingsScreen";
import { eventually, isPhone, press, readTexts, story, text } from "../support/story";

const FOLDER = "plugins/callout-studio";
const BROKEN = '{"version": 2, "callouts": [{"id": "rec';
const BANNER = ".cs-readonly-banner";

const readBanner = (): Promise<string[]> => readTexts(`${BANNER} .cs-readonly-banner-title, ${BANNER} button`);
const pressInBanner = (button: string): Promise<void> => press($(BANNER).$(`button=${button}`));
const readIds = async (): Promise<string[]> => {
	const data = JSON.parse((await readConfigFile(DATA_FILE)) ?? "{}") as { callouts?: { id: string }[] };
	return (data.callouts ?? []).map(({ id }) => id);
};

/** All that the plugin works with now, saved or not. */
const readSetup = (): Promise<string> =>
	inMainWindow(() =>
		browser.executeObsidian(({ plugins: { calloutStudio } }) =>
			JSON.stringify([calloutStudio.settings, calloutStudio.registry.getAll()]),
		),
	);

/**
 * Use every control of the open page that changes something, also one that looks
 * switched off: press it, or move its row with the keyboard. Gives those that
 * opened a window or a menu.
 */
const useEveryControl = (): Promise<string[]> =>
	browser.execute(async () => {
		const page = document.querySelector(".setting-page")!;
		const controls = page.querySelectorAll<HTMLElement>(
			".checkbox-container, button, .clickable-icon, .mod-add-item, .setting-item.mod-action, input:enabled",
		);
		const LEAVES_IT = "[class*=back-button], .callout-studio-more-btn";
		const countOpen = (): number => document.querySelectorAll(".modal, .menu").length;
		const open = countOpen();
		const opened: string[] = [];
		for (const control of Array.from(controls).filter((each) => !each.matches(LEAVES_IT))) {
			if (control.matches(".mod-drag-handle")) {
				const down = { key: "ArrowDown", altKey: true, bubbles: true };
				control.dispatchEvent(new KeyboardEvent("keydown", down));
			} else control.click();
			await new Promise((done) => window.setTimeout(done, 20));
			if (countOpen() !== open) opened.push(control.getAttribute("aria-label") ?? control.innerText);
		}
		return opened;
	});

story(
	"Saving that is paused",
	() => {
		it("says so when the settings file breaks, and writes nothing over it", async () => {
			await closeWelcome();
			await addCallouts(ownCallout("recipe", "Recipe"));
			await eventually(readIds, ["recipe"]);
			await openSettings();
			await writeConfigFile(DATA_FILE, BROKEN);
			await eventually(async () => (await readBanner())[0], text("saveStatus.titlePaused"));
			await inMainWindow(() => addCallouts(ownCallout("later", "Later")));
			await browser.pause(1500);
			assert.equal(await readConfigFile(DATA_FILE), BROKEN);
		});

		it("shows it outside of the settings too", async () => {
			await inMainWindow(async () => {
				const words = text((await isPhone()) ? "statusBar.pausedNotice" : "statusBar.paused");
				const read = (): Promise<string[]> => readTexts(".cs-paused-status, .notice-message");
				await eventually(async () => (await read()).some((shown) => shown.includes(words)), true);
			});
		});

		it("refuses to delete, import and reset", async () => {
			const refused = text("notice.blockedWhilePaused");
			await pressRowButton(text("settings.importTitle"));
			await noticeSays(refused);
			await pressRowButton(text("settings.resetAll"));
			await noticeSays(refused);
			await openPage(text("settings.myCalloutTypes"));
			await chooseFromRowMenu("Recipe", text("settings.deleteAction"));
			await noticeSays(refused);
			await leavePage();
		});

		it("changes nothing, and opens nothing, from any page", async () => {
			const history = text("settings.versionHistory");
			for (const page of (await pageNames()).filter((name) => name !== history)) {
				await openPage(page);
				const before = await readSetup();
				const opened = await useEveryControl();
				assert.deepEqual({ page, opened, setup: await readSetup() }, { page, opened: [], setup: before });
				await dismissNotices();
				await leavePage();
			}
		});

		it("replaces the broken file after a yes, and keeps a copy of it", async () => {
			await pressInBanner(text("saveStatus.replaceUnreadable"));
			await answerQuestion(text("confirm.cancel"));
			assert.equal(await readConfigFile(DATA_FILE), BROKEN);
			await pressInBanner(text("saveStatus.replaceUnreadable"));
			await answerQuestion(text("saveStatus.replaceUnreadable"));
			await eventually(readBanner, []);
			assert.ok((await readIds()).includes("recipe"));
			const copies = await listConfigFolder(`${FOLDER}/backups`);
			const kept = await Promise.all(copies.map((name) => readConfigFile(`${FOLDER}/backups/${name}`)));
			assert.ok(kept.includes(BROKEN), copies.join());
			await dismissNotices();
		});

		it("puts the file back when it is gone", async () => {
			await deleteConfigFile(DATA_FILE);
			await inMainWindow(() => addCallouts(ownCallout("after", "After")));
			await eventually(readBanner, [text("saveStatus.titlePaused"), text("saveStatus.restoreSettings")]);
			await pressInBanner(text("saveStatus.restoreSettings"));
			await answerQuestion(text("saveStatus.restoreSettings"));
			await eventually(readBanner, []);
			await eventually(async () => (await readIds()).includes("after"), true);
			await dismissNotices();
		});

		it("goes on by itself when the file comes back whole", async () => {
			const whole = (await readConfigFile(DATA_FILE))!;
			await writeConfigFile(DATA_FILE, whole.slice(0, 40));
			await eventually(async () => (await readBanner())[0], text("saveStatus.titlePaused"));
			await writeConfigFile(DATA_FILE, whole);
			await eventually(readBanner, []);
			await dismissNotices();
		});

		it("leaves a file of a newer version alone, also after Obsidian starts again", async () => {
			const newer = (await readConfigFile(DATA_FILE))!.replace(/"version": *\d+/, '"version": 9000');
			assert.ok(newer.includes("9000"));
			await writeConfigFile(DATA_FILE, newer);
			const says = async (): Promise<boolean> =>
				(await $(BANNER).getText()).includes(text("saveStatus.guide.newerVersion"));
			await $(BANNER).waitForDisplayed();
			await eventually(says, true);
			await browser.switchToWindow((await browser.getWindowHandles())[0]!);
			await browser.reloadObsidian();
			await addCallouts(ownCallout("never", "Never"));
			await browser.pause(1500);
			assert.equal(await readConfigFile(DATA_FILE), newer);
			// What says so outside of the settings leads there.
			await press($(".cs-paused-status, .notice-cta"));
			await showOpenedSettings();
			await $(BANNER).waitForDisplayed();
			await eventually(says, true);
		});
	},
	{ errors: ["failed to read JSON", "settings will not be written this session"] },
);
