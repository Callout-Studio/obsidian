/**
 * e2e/support/notices.ts — the messages Obsidian shows in a corner for a while.
 */
import { browser } from "@wdio/globals";
import { eventually, readTexts } from "./story";

const readNotices = (): Promise<string[]> => readTexts(".notice-message");

/** Press every notice on the screen away, so that none lies over what is pressed next. */
export async function dismissNotices(): Promise<void> {
	await browser.waitUntil(async () => {
		await browser.execute(() => {
			for (const notice of document.querySelectorAll<HTMLElement>(".notice")) notice.click();
		});
		return (await readNotices()).length === 0;
	});
}

/** Wait for a notice with `words`, and close it, so that the next one is told apart. */
export async function noticeSays(words: string): Promise<void> {
	await eventually(async () => (await readNotices()).some((notice) => notice.includes(words)), true);
	await dismissNotices();
}
