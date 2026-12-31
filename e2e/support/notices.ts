/**
 * e2e/support/notices.ts — the messages Obsidian shows in a corner for a while.
 */
import { $, browser } from "@wdio/globals";
import { eventually, press, readTexts } from "./story";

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

/** Wait for a notice with `words`. It comes up in the window in front, so before a step in another one. */
export async function noticeIsShown(words: string): Promise<void> {
	await eventually(async () => (await readNotices()).some((notice) => notice.includes(words)), true);
}

/** Wait for a notice with `words`, and close it, so that the next one is told apart. */
export async function noticeSays(words: string): Promise<void> {
	await noticeIsShown(words);
	await dismissNotices();
}

/** Press the only button in the notice with `words`. Obsidian can have a notice of its own beside it. */
export const pressInNotice = (words: string): Promise<void> =>
	press(
		$(
			`//*[contains(concat(@class, " "), "notice ")][contains(normalize-space(), '${words}')]//*[contains(@class, "notice-cta")]`,
		),
	);

/** Press Undo in the notice with `words`, and close what it leaves on the screen. */
export async function undoFromNotice(words: string): Promise<void> {
	await pressInNotice(words);
	await dismissNotices();
}
