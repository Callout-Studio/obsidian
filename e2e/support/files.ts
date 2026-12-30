/**
 * e2e/support/files.ts — files that go in and out of Obsidian: one the user picks
 * from the computer, one the plugin offers to save, and those in the vault.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { obsidianPage } from "wdio-obsidian-service";
import type { ChainablePromiseElement } from "webdriverio";
import { inMainWindow } from "./settingsScreen";

/** The plugin's settings file. */
export const DATA_FILE = "plugins/callout-studio/data.json";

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
export async function pickFile(name: string, contents: string | Buffer): Promise<void> {
	const file = path.join(await mkdtemp(path.join(tmpdir(), "callout-studio-")), name);
	await writeFile(file, contents);
	// The last one: on a phone the window before may still be sliding away.
	await $(`(//input[@type="file"])[last()]`).addValue(file);
}

/** Drop a text file called `name` on `target`. Its place has to light up while the file is over it. */
export async function dropFile(target: ChainablePromiseElement, name: string, contents: string): Promise<void> {
	const lit = await browser.execute(
		(host: HTMLElement, fileName, words) => {
			const dataTransfer = new DataTransfer();
			dataTransfer.items.add(new File([words], fileName));
			const after = (type: string): boolean => {
				host.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
				return host.closest(".is-drop-target") !== null;
			};
			return ["dragover", "dragleave", "dragover", "drop"].map(after);
		},
		await target,
		name,
		contents,
	);
	assert.deepEqual(lit, [true, false, true, false]);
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

/**
 * Where `name` is on the disk, in the vault's folder of settings. The files in it are
 * read and written from outside of Obsidian, as a sync service and the user do.
 */
const inConfig = (name: string): string => path.join(obsidianPage.getVaultPath(), ".obsidian", name);

/** Write `contents` to `name` in the vault's folder of settings, with the folders it is in. */
export async function writeConfigFile(name: string, contents: string): Promise<void> {
	const file = inConfig(name);
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, contents);
}

/** What `name` in the vault's folder of settings holds; null while there is no such file. */
export async function readConfigFile(name: string): Promise<string | null> {
	return readFile(inConfig(name), "utf8").catch(() => null);
}

/** Take the file `name` out of the vault's folder of settings. */
export async function deleteConfigFile(name: string): Promise<void> {
	await unlink(inConfig(name));
}

/** The names in a folder inside the vault's folder of settings; none while there is no such folder. */
export async function listConfigFolder(name: string): Promise<string[]> {
	return readdir(inConfig(name)).catch(() => []);
}
