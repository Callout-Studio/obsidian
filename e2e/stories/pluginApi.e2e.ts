/**
 * e2e/stories/pluginApi.e2e.ts — another plugin that uses docs/API.md as it is written
 * there: it asks for the callouts once Obsidian is ready, makes a command of each, and
 * listens for changes. It starts before this plugin, and it stays when this one is
 * switched off, updated or gone.
 */
import { browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { obsidianPage } from "wdio-obsidian-service";
import type { CalloutDetails } from "../../src/api/types";
import { addCallouts, changeCallout, ownCallout, removeCallouts } from "../support/callouts";
import { readConfigFile, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readWriting, writeAt } from "../support/notes";
import { installPlugin } from "../support/otherPlugins";
import { eventually, story } from "../support/story";
import { chooseTheme, installTheme } from "../support/themes";

const OTHER = "a-reader";
const OURS = "callout-studio";
const PLUGINS = "community-plugins.json";

/** The example of docs/API.md, in JavaScript. */
const CODE = `
const { Plugin } = require("obsidian");

function getCalloutStudio(app) {
	const api = app.plugins.plugins["callout-studio"]?.api;
	return api && api.version >= 2 ? api : null;
}

module.exports = class extends Plugin {
	onload() {
		this.heard = 0;
		this.names = [];
		this.early = getCalloutStudio(this.app) !== null;
		this.app.workspace.onLayoutReady(() => {
			const api = getCalloutStudio(this.app);
			if (!api) return;
			this.read(api);
			this.register(api.onChange(() => {
				this.heard += 1;
				this.read(api);
			}));
		});
	}

	read(api) {
		for (const { id } of this.names) this.removeCommand(id);
		this.names = api.getCallouts();
		for (const { id, title } of this.names) {
			this.addCommand({ id, name: title, editorCallback: (editor) => editor.replaceSelection("> [!" + id + "] " + title) });
		}
	}
};
`;

/** The commands the other plugin offers now. */
const readOffered = (): Promise<string[]> =>
	browser.executeObsidian(({ app }, plugin) => {
		const { commands } = app as unknown as { commands: { commands: Record<string, { name: string }> } };
		const own = Object.entries(commands.commands).filter(([id]) => id.startsWith(`${plugin}:`));
		return own.map(([, { name }]) => name.replace(/^.*?: /, "")).sort();
	}, OTHER);

/** What the other plugin noted down. */
const readOther = (): Promise<{ heard: number; early: boolean }> =>
	browser.executeObsidian(({ app }, plugin) => {
		const { plugins } = app as unknown as {
			plugins: { plugins: Record<string, { heard: number; early: boolean }> };
		};
		const { heard, early } = plugins.plugins[plugin]!;
		return { heard, early };
	}, OTHER);

const readDetails = (id: string): Promise<CalloutDetails | undefined> =>
	browser.executeObsidian(
		({ plugins: { calloutStudio } }, wanted) =>
			calloutStudio.api.getCalloutsDetailed().find((callout) => callout.id === wanted),
		id,
	);

const has = async (name: string): Promise<boolean> => (await readOffered()).includes(name);

story("Another plugin that asks for the callouts", () => {
	it("has them once Obsidian is ready, though it starts first", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe", ["dish"]));
		await installPlugin(OTHER, "Reader", CODE);
		await eventually(() => has("Recipe"), true);
		await browser.pause(1000);
		// Obsidian starts the plugins in the order of this file.
		const order = JSON.parse((await readConfigFile(PLUGINS))!) as string[];
		await writeConfigFile(PLUGINS, JSON.stringify([OTHER, ...order.filter((id) => id !== OTHER)]));
		await browser.reloadObsidian();
		await eventually(() => has("Recipe"), true);
		assert.equal((await readOther()).early, false);
		assert.ok(await has("Warning"));
	});

	it("writes one in a note, and it is drawn", async () => {
		await openNote("Other.md", "", "live preview");
		await writeAt("‸");
		await browser.executeObsidianCommand(`${OTHER}:recipe`);
		await eventually(readWriting, "> [!recipe] Recipe‸");
	});

	it("hears of a callout that is added, renamed and deleted", async () => {
		await addCallouts(ownCallout("new one", "New one"));
		await eventually(() => has("New one"), true);
		await changeCallout("new one", { displayName: "Renamed" });
		await eventually(() => has("Renamed"), true);
		assert.equal(await has("New one"), false);
		await removeCallouts("new one");
		await eventually(() => has("Renamed"), false);
	});

	it("is told the color of the mode on the screen, and which callouts the theme draws", async () => {
		const own = ownCallout("recipe", "Recipe");
		const setMode = (theme: string): Promise<void> =>
			browser.executeObsidian(({ app }, name) => {
				(app as unknown as { changeTheme(name: string): void }).changeTheme(name);
			}, theme);
		await setMode("obsidian");
		await eventually(async () => (await readDetails("recipe"))?.color, own.colorDark);
		await setMode("moonstone");
		await eventually(async () => (await readDetails("recipe"))?.color, own.colorLight);
		assert.equal((await readDetails("tip"))?.themeStyled, false);
		const { heard } = await readOther();
		await installTheme("Red", '.callout[data-callout="tip"] .callout-title { color: rgb(200, 0, 0); }');
		await chooseTheme("Red");
		await eventually(async () => (await readDetails("tip"))?.themeStyled, true);
		assert.ok((await readOther()).heard > heard, "a change of theme is told too");
		await chooseTheme("");
		await eventually(async () => (await readDetails("tip"))?.themeStyled, false);
	});

	it("hears nothing any more once it is switched off", async () => {
		const readListeners = (): Promise<boolean> =>
			browser.execute(() => Boolean((window as unknown as { heardLate?: boolean }).heardLate));
		await browser.executeObsidian(({ app }, plugin) => {
			const { plugins } = app as unknown as { plugins: { plugins: Record<string, { read(): void }> } };
			plugins.plugins[plugin]!.read = () => {
				(window as unknown as { heardLate: boolean }).heardLate = true;
			};
		}, OTHER);
		await obsidianPage.disablePlugin(OTHER);
		await addCallouts(ownCallout("late", "Late"));
		await browser.pause(300);
		assert.equal(await readListeners(), false);
		await obsidianPage.enablePlugin(OTHER);
		await eventually(() => has("Late"), true);
	});

	it("goes on without this plugin, and finds it again", async () => {
		await obsidianPage.disablePlugin(OURS);
		// What it holds still answers, and what it asks for is not there.
		assert.ok(await has("Recipe"));
		await obsidianPage.disablePlugin(OTHER);
		await obsidianPage.enablePlugin(OTHER);
		await eventually(readOffered, []);
		await obsidianPage.enablePlugin(OURS);
		await obsidianPage.disablePlugin(OTHER);
		await obsidianPage.enablePlugin(OTHER);
		await eventually(() => has("Recipe"), true);
	});
});
