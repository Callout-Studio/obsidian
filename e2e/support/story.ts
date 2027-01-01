/**
 * e2e/support/story.ts — what every story is made of.
 *
 * A story is a chain of steps in one running Obsidian: each step does one thing
 * a user does, and then waits until something has really changed. So a step that
 * fails ends its story, because the next steps stand on it.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import type { ChainablePromiseElement } from "webdriverio";
import { en } from "../../src/i18n/en";

/**
 * What an Obsidian from an old installer writes when the settings' window closes with
 * the mouse still over a switch, also without this plugin. An error of anybody's
 * code says more: what was thrown stands after it.
 */
const WINDOW_CLOSED = /0:0 Uncaught$/;

/**
 * What Obsidian 1.13 writes when it measures one of its windows that was closed a moment ago,
 * as it can on a Mac. Obsidian 1.16 asks first whether the window is still there.
 */
const WINDOW_GONE = /obsidian\.md\/app\.js .*getZoomFactor is not a function$/;

/**
 * One story. It also fails when anything wrote an error to the console, in
 * Obsidian's window or in the settings': the plugin catches most of its own
 * errors, so a step can look fine after one.
 *
 * `only` leaves a story out where there is nothing to do: a phone has no right-click.
 * `errors` are parts of those that belong to it: a story may break something on purpose.
 */
export function story(
	name: string,
	steps: () => void,
	{ only, errors = [] }: { only?: "computer" | "phone"; errors?: string[] } = {},
): void {
	describe(name, function () {
		this.bail(true);
		if (only) {
			before(async function () {
				if ((await isPhone()) !== (only === "phone")) this.skip();
			});
		}
		steps();
		afterEach("nothing wrote an error to the console", async () => {
			const lines = (await browser.getLogs("browser")) as { level: string; message: string }[];
			const written = lines.filter(({ level }) => level === "SEVERE").map(({ message }) => message);
			assert.deepEqual(
				written.filter(
					(line) =>
						!WINDOW_CLOSED.test(line) &&
						!WINDOW_GONE.test(line) &&
						!errors.some((part) => line.includes(part)),
				),
				[],
			);
		});
	});
}

/**
 * Wait until `read` gives `expected`. There are no fixed waits in the stories: a
 * slow computer only takes longer. On a timeout it fails with what `read` gave
 * last beside what it should have been.
 */
export async function eventually<T>(read: () => Promise<T>, expected: T): Promise<void> {
	let last: T | undefined;
	try {
		await browser.waitUntil(async () => isDeepStrictEqual((last = await read()), expected));
	} catch {
		assert.deepEqual(last, expected);
	}
}

/**
 * The text of everything on screen that matches, read in one go: Obsidian takes
 * notices and rows away by itself, between two questions of WebDriver.
 */
export const readTexts = (selector: string): Promise<string[]> =>
	browser.execute(
		(css) =>
			Array.from(document.querySelectorAll<HTMLElement>(css))
				.filter((el) => el.isShown())
				.map((el) => el.innerText.trim()),
		selector,
	);

/**
 * What a list shows once it stands still: the same twice, and not empty. A list
 * that follows the typing is drawn again a little after the last key.
 */
export async function settled(readList: () => Promise<string[]>): Promise<string[]> {
	let last: string[] = [];
	await browser.waitUntil(
		async () => {
			const before = last;
			last = await readList();
			return last.length > 0 && isDeepStrictEqual(before, last);
		},
		{ timeoutMsg: "the list stays empty, or never stands still" },
	);
	return last;
}

/**
 * Check every row of a table, and then show all that are wrong together. `read`
 * gives what a row comes to; it is asked again until it is what the table says.
 * A slow computer gets the usual time, until a row is wrong: a table has many, and
 * after a fault all of them can be.
 */
export async function eventuallyEach<T>(
	table: Record<string, T>,
	prepare: (row: string) => Promise<() => Promise<T>>,
): Promise<void> {
	const actual: Record<string, T> = {};
	let timeout: number | undefined;
	for (const [row, expected] of Object.entries(table)) {
		const read = await prepare(row);
		await browser
			.waitUntil(async () => isDeepStrictEqual((actual[row] = await read()), expected), { timeout })
			.catch(() => (timeout = ROW_MS));
	}
	assert.deepEqual(actual, table);
}

/** How long a row of a table gets after one was wrong. */
const ROW_MS = 2_000;

/**
 * Click `target` once it is there and has stopped moving. Obsidian slides windows and pages
 * in, and WebDriver clicks the place where the element was when it asked. A window can stand
 * still for a moment before it slides, but Obsidian hides the pointer until it has arrived. On
 * a slow computer a page can start to slide only after the element was seen to stand still: then
 * something else is in that place, WebDriver clicks nothing, and it is tried again.
 */
export async function press(target: ChainablePromiseElement): Promise<void> {
	await target.waitForDisplayed();
	await $("body.hide-cursor").waitForExist({ reverse: true });
	await target.waitForStable();
	let covered: unknown;
	const click = async (): Promise<boolean> => {
		try {
			await target.click();
			return true;
		} catch (error) {
			if (!String(error).includes("click intercepted")) throw error;
			covered = error;
			return false;
		}
	};
	await browser.waitUntil(click).catch((error: unknown) => {
		throw covered ?? error;
	});
}

/**
 * Put the cursor in `field`, and select what is there. On a phone, two taps after each other or the
 * keys for it also open a menu of the system, and on a Mac all of Obsidian stands still until that closes.
 */
export async function selectIn(field: ChainablePromiseElement): Promise<void> {
	if (!(await field.isFocused())) await press(field);
	await browser.execute(() => (document.activeElement as HTMLInputElement).select());
}

/** Take out what is in `field`, and type `words` key by key. */
export async function typeInto(field: ChainablePromiseElement, words: string): Promise<void> {
	await selectIn(field);
	await browser.keys("Backspace");
	if (words) await browser.keys([...words]);
}

/** Paste `words` in the field that has the keyboard. The system's own clipboard belongs to every run at once. */
export async function pasteInField(words: string): Promise<void> {
	await browser.execute((pasted) => {
		const clipboardData = new DataTransfer();
		clipboardData.setData("text", pasted);
		document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
	}, words);
}

/** Whether this run has Obsidian's phone interface. */
export async function isPhone(): Promise<boolean> {
	return browser.executeObsidian(({ obsidian }) => obsidian.Platform.isPhone);
}

/** Whether the running Obsidian is older than `version`, for what Obsidian itself does differently. */
export function isOlderThan(version: string): boolean {
	return browser.getObsidianVersion().localeCompare(version, "en", { numeric: true }) < 0;
}

/** The English text behind a key of src/i18n/en.ts, with its {{variables}} filled in. */
export function text(key: string, variables: Record<string, string> = {}): string {
	const words = en[key];
	assert.ok(words !== undefined, `src/i18n/en.ts has no "${key}"`);
	return words.replace(/\{\{(\w+)\}\}/g, (_, name: string) => variables[name] ?? "");
}
