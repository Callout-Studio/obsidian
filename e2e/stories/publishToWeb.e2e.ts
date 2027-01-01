/**
 * e2e/stories/publishToWeb.e2e.ts — Publish to the web: the sidebar asks for the service,
 * writes its files into the vault, keeps them up to date, and never writes over a file
 * that the user changed without asking. On a phone it is a drawer over the notes.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { access, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readOpenNote } from "../support/notes";
import { installPlugin } from "../support/otherPlugins";
import { runFromPalette } from "../support/palette";
import { answerQuestion } from "../support/questions";
import { chooseFromField } from "../support/listField";
import { pressMenuItem } from "../support/menu";
import { closeSettings, openSettings, pressRowButton, showOpenedSettings, rowCalled } from "../support/settingsScreen";
import { eventually, press, readTexts, story, text } from "../support/story";

const VIEW = ".workspace-leaf-content[data-type=callout-studio-publish-to-web]";
const inVault = (name: string): string => path.join(obsidianPage.getVaultPath(), name);
const read = (name: string): Promise<string | null> => readFile(inVault(name), "utf8").catch(() => null);
const exists = (name: string): Promise<boolean> =>
	access(inVault(name)).then(
		() => true,
		() => false,
	);
/** The notes in the vault that the plugin wrote for a service, by their path. */
async function readWrittenNotes(): Promise<Record<string, string>> {
	const paths = await browser.executeObsidian(({ app }) => app.vault.getMarkdownFiles().map(({ path }) => path));
	const notes = await Promise.all(paths.map(async (path) => [path, (await read(path)) ?? ""] as const));
	return Object.fromEntries(notes.filter(([, note]) => note.includes("callout-studio-")));
}

/** Turn Obsidian's own Publish on or off, as its switch in Core plugins does. */
async function turnPublish(on: boolean): Promise<void> {
	await browser.executeObsidian(async ({ app }, wanted) => {
		const { internalPlugins } = app as unknown as {
			internalPlugins: {
				getPluginById(id: string): Record<"enable" | "disable", (byUser: boolean) => unknown>;
			};
		};
		await internalPlugins.getPluginById("publish")[wanted ? "enable" : "disable"](true);
	}, on);
}

/** The tab of Digital Garden's that its Publication Center is. */
const CENTER = "digital-garden-publication-center";

/** Digital Garden, as far as the panel uses it: a tab that is opened once, and brought forward after that. */
const DIGITAL_GARDEN = `
const { ItemView, Plugin } = require("obsidian");
class Center extends ItemView {
	getViewType() { return "${CENTER}"; }
	getDisplayText() { return "Publication Center"; }
}
module.exports = class extends Plugin {
	onload() { this.registerView("${CENTER}", (leaf) => new Center(leaf)); }
	async openGardenPlugins() {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType("${CENTER}")[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: "${CENTER}", active: true });
		}
		workspace.revealLeaf(leaf);
	}
};`;

const pressButton = (name: string): Promise<void> => press($(VIEW).$(`button=${text(name)}`));
const readButtons = (): Promise<string[]> => readTexts(`${VIEW} button`);

story(
	"Publishing to the web",
	() => {
		it("asks which service, and writes nothing yet", async () => {
			await closeWelcome();
			await addCallouts(ownCallout("recipe", "Recipe"));
			await openNote("Site.md", "Words", "live preview");
			await openSettings();
			await press($(rowCalled(text("web.title")).replace(".//", "//")).$(`button=${text("web.setUp")}`));
			await browser.switchToWindow((await browser.getWindowHandles())[0]!);
			await eventually(
				async () => (await readTexts(`${VIEW} .cs-web-choice-name`)).sort(),
				["web.serviceGarden", "web.servicePublish", "web.serviceQuartz"].map((name) => text(name)).sort(),
			);
			assert.equal(await exists("publish.js"), false);
		});

		it("writes the two files of Obsidian Publish, with the callout in them", async () => {
			await press($(`${VIEW} .cs-web-choices`).$(`.cs-web-choice-name=${text("web.servicePublish")}`));
			await pressButton("web.write");
			await eventually(() => exists("publish.js"), true);
			await eventually(async () => (await read("publish.css"))?.includes("recipe"), true);
			assert.match((await read("publish.css"))!, /hide-title/);
		});

		it("follows a callout that changes", async () => {
			await changeCallout("recipe", { colorLight: "#0a0b0c" });
			await eventually(async () => /#0a0b0c|10, 11, 12/.test((await read("publish.css"))!), true);
		});

		it("keeps what the user wrote around its own part", async () => {
			const mine = "body { color: rebeccapurple; }\n";
			await writeFile(inVault("publish.css"), mine + (await read("publish.css")));
			await changeCallout("recipe", { colorLight: "#0d0e0f" });
			await eventually(async () => /#0d0e0f|13, 14, 15/.test((await read("publish.css"))!), true);
			assert.ok((await read("publish.css"))!.startsWith(mine));
		});

		it("asks before it replaces its part when that was edited", async () => {
			const edited = (await read("publish.css"))!.replaceAll("#0d0e0f", "#ffffff");
			assert.notEqual(edited, await read("publish.css"));
			await writeFile(inVault("publish.css"), edited);
			await eventually(async () => (await readButtons()).includes(text("web.update")), true);
			await pressButton("web.update");
			await answerQuestion(text("confirm.cancel"));
			assert.equal(await read("publish.css"), edited);
			await pressButton("web.update");
			await answerQuestion(text("confirm.overwriteFilesOk"));
			await eventually(async () => (await read("publish.css"))!.includes("#ffffff"), false);
		});

		it("offers the files again when they are gone, and does not bring them back alone", async () => {
			await unlink(inVault("publish.js"));
			await unlink(inVault("publish.css"));
			await eventually(async () => (await readButtons()).includes(text("web.write")), true);
			await changeCallout("recipe", { colorLight: "#010203" });
			await browser.pause(1500);
			assert.equal(await exists("publish.css"), false);
		});

		it("leads to where Obsidian's own Publish is turned on, and says nothing once it is", async () => {
			const says = async (key: string): Promise<boolean> =>
				(await readTexts(`${VIEW} .cs-web-prereq`)).join().includes(text(key));
			await turnPublish(false);
			await eventually(() => says("web.prereqPublishButton"), true);
			await pressButton("web.prereqPublishButton");
			await showOpenedSettings();
			await eventually(async () => (await readTexts(".setting-item-name")).includes("Publish"), true);
			await closeSettings();
			await turnPublish(true);
			await eventually(() => says("web.prereqPublishButton"), false);
		});

		it("writes one note for Digital Garden", async () => {
			await chooseFromField($(`${VIEW} .cs-web-top`), text("web.serviceGarden"));
			await pressButton("web.writeNote");
			await eventually(
				async () => (await readTexts(`${VIEW} button`)).includes(text("web.actionOpenNote")),
				true,
			);
			assert.ok(
				Object.values(await readWrittenNotes())
					.join()
					.includes("dg-publish: true"),
			);
		});

		it("writes another for Quartz, and puts it back after it was changed by hand", async () => {
			await chooseFromField($(`${VIEW} .cs-web-top`), text("web.serviceQuartz"));
			await pressButton("web.writeNote");
			await eventually(async () => Object.keys(await readWrittenNotes()).length, 2);
			const [name, written] = Object.entries(await readWrittenNotes()).find(([, note]) =>
				note.includes("callout-studio-quartz: "),
			)!;
			await writeFile(inVault(name), written.replace(/[A-Za-z0-9+/]{40}/, "A".repeat(40)));
			await eventually(async () => (await readButtons()).includes(text("web.update")), true);
			await pressButton("web.update");
			await eventually(async () => (await read(name)) === written, true);
		});

		it("still has its service and one panel after a restart", async () => {
			await browser.reloadObsidian();
			await runFromPalette(text("web.command"));
			await eventually(async () => (await readTexts(`${VIEW} .cs-web-top .dropdown`)).length, 1);
			assert.ok((await readTexts(`${VIEW} .cs-web-top`)).join().includes(text("web.serviceQuartz")));
			await runFromPalette(text("web.command"));
			assert.equal((await readTexts(`${VIEW} .cs-web-top`)).length, 1);
			assert.equal(await exists("publish.css"), false);
		});
	},
	{ only: "computer" },
);

story(
	"Publishing to the web on a phone",
	() => {
		const drawerIsGone = (): Promise<unknown> => $(VIEW).waitForDisplayed({ reverse: true });

		/** What sticks out of the panel at the sides, by its words. */
		const readTooWide = (): Promise<string[]> =>
			browser.execute((view) => {
				const panel = document.querySelector(view)!.getBoundingClientRect();
				return Array.from(
					document.querySelectorAll<HTMLElement>(`${view} .cs-web-top, ${view} .cs-web-scroll *`),
				)
					.filter((el) => el.isShown())
					.filter((el) => {
						const { left, right } = el.getBoundingClientRect();
						return left < panel.left - 1 || right > panel.right + 1;
					})
					.map((el) => el.innerText);
			}, VIEW);

		it("starts from the settings, in a drawer over the note", async () => {
			await closeWelcome();
			await installPlugin("digitalgarden", "Digital Garden", DIGITAL_GARDEN);
			await openNote("Site.md", "Words", "live preview");
			await openSettings();
			await pressRowButton(text("web.title"));
			await eventually(
				async () => (await readTexts(`${VIEW} .cs-web-choice-name`)).sort(),
				["web.serviceGarden", "web.servicePublish", "web.serviceQuartz"].map((name) => text(name)).sort(),
			);
		});

		it("writes the files of Obsidian Publish, and says what a computer says at a ?", async () => {
			await press($(`${VIEW} .cs-web-choices`).$(`.cs-web-choice-name=${text("web.servicePublish")}`));
			const words = await readTexts(`${VIEW} .cs-web-row-text`);
			assert.ok(words.includes(text("web.stepPublishDomainWhy")));
			assert.deepEqual(await readTooWide(), []);
			await pressButton("web.write");
			await eventually(() => exists("publish.js"), true);
			await eventually(() => exists("publish.css"), true);
		});

		it("keeps its list of services open while the vault changes behind it", async () => {
			await press($(`${VIEW} .cs-web-top .dropdown`));
			await obsidianPage.write("Another.md", "Words");
			await browser.pause(2000);
			assert.ok(await $(".menu").isDisplayed());
			await pressMenuItem(text("web.serviceGarden"));
			await eventually(async () => (await readButtons()).includes(text("web.writeNote")), true);
		});

		it("keeps the steps in view when it writes the garden's note, and shows the note when asked", async () => {
			await pressButton("web.writeNote");
			await eventually(async () => (await readButtons()).includes(text("web.actionOpenNote")), true);
			assert.deepEqual(await readTooWide(), []);
			await pressButton("web.actionOpenNote");
			await drawerIsGone();
			await eventually(readOpenNote, "callout-studio-web.md");
		});

		it("shows what Digital Garden opens, also when it was open already", async () => {
			for (const time of ["first", "second"]) {
				await runFromPalette(text("web.command"));
				await pressButton("web.actionGardenPlugins");
				await drawerIsGone();
				await $(`.mod-root .workspace-leaf-content[data-type=${CENTER}]`).waitForDisplayed({
					timeoutMsg: `the Publication Center is not on the screen the ${time} time`,
				});
			}
		});

		it("writes Quartz's note, and leaves its plugin to a computer", async () => {
			await runFromPalette(text("web.command"));
			await chooseFromField($(`${VIEW} .cs-web-top`), text("web.serviceQuartz"));
			const words = await readTexts(`${VIEW} .cs-web-row-text`);
			assert.ok(words.includes(text("web.quartzOnComputer", { panel: text("web.title") })));
			assert.deepEqual(await readTexts(`${VIEW} .cs-web-code`), []);
			assert.deepEqual(await readTooWide(), []);
			await pressButton("web.writeNote");
			await eventually(async () => Object.keys(await readWrittenNotes()).length, 2);
		});
	},
	{ only: "phone" },
);
