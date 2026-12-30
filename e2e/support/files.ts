/**
 * e2e/support/files.ts — files that go in and out of Obsidian: one the user picks
 * from the computer, one the plugin offers to save, and those in the vault.
 */
import { $, browser } from "@wdio/globals";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { inMainWindow } from "./settingsScreen";

/** A file as it was offered to the user to save. */
export interface SavedFile {
	name: string;
	contents: string;
}

/**
 * Pick a file called `name` in the window that is open. The system's own file
 * window cannot be pressed from a test, so the file goes straight to the field
 * that opens it.
 */
export async function pickFile(name: string, contents: string): Promise<void> {
	const file = path.join(await mkdtemp(path.join(tmpdir(), "callout-studio-")), name);
	await writeFile(file, contents);
	// The last one: on a phone the window before may still be sliding away.
	await $(`(//input[@type="file"])[last()]`).addValue(file);
}

/** Run `act`, and give the file it offers to save, in place of the system's Save window. */
export async function readOfferedFile(act: () => Promise<void>): Promise<SavedFile> {
	await inMainWindow(() =>
		browser.execute(() => {
			HTMLAnchorElement.prototype.click = function () {
				// Links have no press of their own: without this one they press as before.
				delete (HTMLAnchorElement.prototype as Partial<HTMLAnchorElement>).click;
				// At once: the plugin lets go of the text right after the press.
				const request = new XMLHttpRequest();
				request.open("GET", this.href, false);
				request.send();
				Object.assign(window, { offeredFile: { name: this.download, contents: request.responseText } });
			};
		}),
	);
	await act();
	return inMainWindow(async () => {
		const read = (): Promise<SavedFile | undefined> =>
			browser.execute(() => (window as { offeredFile?: SavedFile }).offeredFile);
		await browser.waitUntil(read, { timeoutMsg: "no file was offered" });
		const file = (await read())!;
		await browser.execute(() => delete (window as { offeredFile?: SavedFile }).offeredFile);
		return file;
	});
}

/** The path of `name` in the vault's folder of settings, `.obsidian`. */
const inConfig = (name: string): string => `.obsidian/${name}`;

/** Write `contents` to `name` in the vault's folder of settings, with the folders it is in. */
export async function writeConfigFile(name: string, contents: string): Promise<void> {
	await inMainWindow(() =>
		browser.executeObsidian(
			async ({ app }, file, words) => {
				await app.vault.adapter.mkdir(file.slice(0, file.lastIndexOf("/")));
				await app.vault.adapter.write(file, words);
			},
			inConfig(name),
			contents,
		),
	);
}

/** What `name` in the vault's folder of settings holds; null while there is no such file. */
export async function readConfigFile(name: string): Promise<string | null> {
	return inMainWindow(() =>
		browser.executeObsidian(
			async ({ app }, file) =>
				(await app.vault.adapter.exists(file)) ? await app.vault.adapter.read(file) : null,
			inConfig(name),
		),
	);
}

/** The names of the files in a folder inside the vault's folder of settings. */
export async function listConfigFolder(name: string): Promise<string[]> {
	return inMainWindow(() =>
		browser.executeObsidian(async ({ app }, folder) => {
			if (!(await app.vault.adapter.exists(folder))) return [];
			const { files } = await app.vault.adapter.list(folder);
			return files.map((file) => file.slice(folder.length + 1));
		}, inConfig(name)),
	);
}
