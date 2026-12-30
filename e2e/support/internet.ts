/**
 * e2e/support/internet.ts — the internet as the stories want it: a file that is there, or
 * a computer that is offline. A story must not depend on what a server answers today.
 *
 * Obsidian loads a page (`requestUrl`) in Electron's main process, and asks for it with a
 * message. Only that message is answered here: the plugin, and Obsidian's own part of the
 * work, run as they are.
 */
import { browser } from "@wdio/globals";
import { readFile } from "node:fs/promises";
import { inE2e } from "./stagePlugin";

/** What `requestUrl` sends, and what comes back. */
interface Electron {
	ipcRenderer: {
		send(channel: string, ...message: unknown[]): void;
		emit(channel: string, event: object, answer: object): void;
	};
}

/** A file of this repository, by its path in it: what a release of the plugin downloads. */
export const repositoryFile = (name: string): Promise<string> => readFile(inE2e("..", name), "utf8");

/**
 * From now on, until Obsidian starts again: an address that ends with a key of `files`
 * gives its text, and every other one is out of reach.
 */
export async function setInternet(files: Record<string, string>): Promise<void> {
	await browser.execute((there) => {
		const page = window as unknown as {
			require(name: "electron"): Electron;
			internet?: typeof there;
			arrivesOnPress?: boolean;
		};
		const isFirst = !page.internet;
		page.internet = there;
		if (!isFirst) return;
		const { ipcRenderer } = page.require("electron");
		const send = ipcRenderer.send.bind(ipcRenderer);
		ipcRenderer.send = (channel, ...message) => {
			if (channel !== "request-url") return send(channel, ...message);
			const [answerTo, { url }] = message as [string, { url: string }];
			const end = Object.keys(page.internet!).find((each) => url.endsWith(each));
			const answer = end
				? { status: 200, headers: {}, body: new TextEncoder().encode(page.internet![end]).buffer }
				: { error: new Error("net::ERR_INTERNET_DISCONNECTED") };
			const arrive = (): number => window.setTimeout(() => void ipcRenderer.emit(answerTo, {}, answer), 300);
			if (page.arrivesOnPress)
				activeDocument.addEventListener("pointerdown", arrive, { capture: true, once: true });
			else arrive();
		};
	}, files);
}

/** Whether a download arrives only after the next press on the screen: in the middle of a drag, however slow the computer. */
export async function downloadsArriveOnPress(wait: boolean): Promise<void> {
	await browser.execute((on) => {
		(window as unknown as { arrivesOnPress?: boolean }).arrivesOnPress = on;
	}, wait);
}
