/**
 * e2e/support/themes.ts — a theme and a CSS snippet of a story's own, written to the
 * disk as when Obsidian installs one, and switched on as in Obsidian's Appearance.
 */
import { browser } from "@wdio/globals";
import { readConfigFile, writeConfigFile } from "./files";

/** Obsidian's own Appearance settings, which are not in its typings. */
interface CustomCss {
	readThemes(): Promise<void>;
	setTheme(name: string): void;
	readSnippets(): Promise<void>;
	setCssEnabledStatus(name: string, on: boolean): void;
}

/**
 * Install the theme `name`. Obsidian makes the folders, as when it installs one: when
 * another program makes both at once it sometimes doesn't watch the inner one, and a
 * later change to the theme goes unseen (17 times of 100).
 */
export async function installTheme(name: string, css: string): Promise<void> {
	await browser.executeObsidian(async ({ app: { vault } }, theme) => {
		for (const folder of ["themes", `themes/${theme}`]) await vault.adapter.mkdir(`${vault.configDir}/${folder}`);
	}, name);
	await writeConfigFile(
		`themes/${name}/manifest.json`,
		JSON.stringify({ name, version: "1.0.0", minAppVersion: "1.0.0", author: "A story" }),
	);
	await writeTheme(name, css);
}

/** Write the CSS of a theme that is installed. While it is on, Obsidian draws it anew by itself. */
export async function writeTheme(name: string, css: string): Promise<void> {
	await writeConfigFile(`themes/${name}/theme.css`, css);
}

/** Choose the theme `name`, or Obsidian's own with "". */
export async function chooseTheme(name: string): Promise<void> {
	await browser.executeObsidian(async ({ app }, chosen) => {
		const { customCss } = app as unknown as { customCss: CustomCss };
		await customCss.readThemes();
		customCss.setTheme(chosen);
	}, name);
}

/** Write the CSS snippet `name`, and turn it on or off. */
export async function setSnippet(name: string, css: string, on: boolean): Promise<void> {
	await writeConfigFile(`snippets/${name}.css`, css);
	await browser.executeObsidian(
		async ({ app }, chosen, wanted) => {
			const { customCss } = app as unknown as { customCss: CustomCss };
			await customCss.readSnippets();
			customCss.setCssEnabledStatus(chosen, wanted);
		},
		name,
		on,
	);
}

/**
 * Draw Obsidian in light or in dark. It is done once the file has it: Obsidian writes it a
 * second later, and goes back to the old one when it reads the file again before that.
 */
export async function drawIn(mode: "light" | "dark"): Promise<void> {
	const scheme = mode === "dark" ? "obsidian" : "moonstone";
	await browser.waitUntil(
		async () => {
			await browser.executeObsidian(({ app }, wanted) => {
				(app as unknown as { changeTheme(name: string): void }).changeTheme(wanted);
			}, scheme);
			return (await readConfigFile("appearance.json"))?.includes(`"${scheme}"`);
		},
		{ timeoutMsg: `Obsidian does not stay ${mode}` },
	);
}
