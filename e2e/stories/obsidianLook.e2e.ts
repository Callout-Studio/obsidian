/**
 * e2e/stories/obsidianLook.e2e.ts — the plugin's screens are drawn by Obsidian's own
 * style sheet, so they follow a theme and the next version of Obsidian. Two things can
 * quietly undo that: a variable that this Obsidian does not have, which leaves a color or
 * a line out, and a rule of ours that changes one of Obsidian's buttons.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { cancelCallout, pressAddCallout, pressEditCallout } from "../support/calloutEditor";
import { addCallouts, ownCallout } from "../support/callouts";
import { readConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { answerQuestion } from "../support/questions";
import {
	chooseFromRowMenu,
	inMainWindow,
	leavePage,
	openPage,
	openSettings,
	pageNames,
} from "../support/settingsScreen";
import { eventually, settled, story, text } from "../support/story";

/** What makes a button look like Obsidian's. */
const PARTS = [
	"color",
	"backgroundColor",
	"boxShadow",
	"borderRadius",
	"borderTopWidth",
	"height",
	"paddingLeft",
	"paddingRight",
	"fontSize",
	"fontWeight",
	"opacity",
] as const;

/** Obsidian's kinds of button and switch. The plugin's own kinds have none of these classes. */
const NATIVE =
	".clickable-icon, .checkbox-container, .dropdown, .modal-button-container button, button:is(.mod-cta, .mod-warning, .mod-destructive)";

/**
 * Every button and switch on the screen that looks different because of a class of ours:
 * each is compared with a copy of itself, beside it, that has only Obsidian's classes.
 */
const readChanged = (): Promise<string[]> =>
	browser.execute(
		(native, parts) => {
			const changed: string[] = [];
			const shown = Array.from(document.querySelectorAll<HTMLElement>(native)).filter(
				(each) => each.offsetParent && each.closest(".setting-page, .vertical-tab-content, .modal"),
			);
			for (const element of shown) {
				const ours = Array.from(element.classList).filter((name) => /^(cs|callout-studio)-/.test(name));
				if (!ours.length) continue;
				const copy = element.cloneNode(true) as HTMLElement;
				copy.classList.remove(...ours);
				element.after(copy);
				const [now, plain] = [getComputedStyle(element), getComputedStyle(copy)];
				for (const part of parts) {
					if (now[part] !== plain[part])
						changed.push(`${ours.join(".")} ${part}: ${now[part]}, not ${plain[part]}`);
				}
				copy.remove();
			}
			return changed;
		},
		NATIVE,
		PARTS,
	);

const setDark = (dark: boolean): Promise<void> =>
	inMainWindow(() =>
		browser.executeObsidian(
			({ app }, theme) => {
				(app as unknown as { changeTheme(name: string): void }).changeTheme(theme);
			},
			dark ? "obsidian" : "moonstone",
		),
	);

story("The look of Obsidian", () => {
	it("uses only variables that this Obsidian has", async () => {
		await closeWelcome();
		const css = await readConfigFile("plugins/callout-studio/styles.css");
		const missing = await browser.execute((sheet) => {
			const style = getComputedStyle(document.body);
			const own = (name: string): boolean => name.startsWith("--cs-") || sheet.includes(`${name}:`);
			const read = Array.from(sheet.matchAll(/var\(\s*(--[\w-]+)\s*\)/g), ([, name]) => name!);
			return Array.from(new Set(read)).filter((name) => !own(name) && !style.getPropertyValue(name));
		}, css!);
		assert.deepEqual(missing, []);
	});

	it("draws Obsidian's buttons and switches as Obsidian does, on every page", async () => {
		await addCallouts(ownCallout("recipe", "Recipe", ["dish"]));
		await openSettings();
		for (const dark of [true, false]) {
			await setDark(dark);
			await eventually(readChanged, []);
			for (const page of await pageNames()) {
				await openPage(page);
				await eventually(async () => ({ page, changed: await readChanged() }), { page, changed: [] });
				await leavePage();
			}
		}
	});

	it("and in its windows", async () => {
		await openPage(text("settings.myCalloutTypes"));
		await pressAddCallout();
		await eventually(readChanged, []);
		await cancelCallout();
		await pressEditCallout("Recipe");
		await eventually(readChanged, []);
		await cancelCallout();
		await inMainWindow(() =>
			browser.executeObsidian(({ app }) => app.vault.create("Uses.md", "> [!recipe] Soup").then(() => {})),
		);
		await chooseFromRowMenu("Recipe", text("settings.deleteAction"));
		await $(".modal button.mod-warning, .modal button.mod-destructive").waitForDisplayed();
		await settled(async () => [await $(".modal:not(.mod-settings)").getText()]);
		await eventually(readChanged, []);
		await answerQuestion(text("confirm.cancel"));
	});
});
