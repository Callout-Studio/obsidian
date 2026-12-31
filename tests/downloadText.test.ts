/**
 * tests/downloadText.test.ts — handing a text file to the user
 * (`src/utils/downloadText.ts`): as a download on a computer, and through
 * Obsidian on a phone, where a download does nothing.
 */
import assert from "node:assert";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import "./support/fakeDom";
import { Notice, Platform, type App } from "obsidian";
import { t } from "../src/i18n";
import { downloadText } from "../src/utils/downloadText";

type ExportTextFile = (text: string, filename: string) => Promise<void>;

/** What was handed over, one line each: how, and the name of the file. */
let handed: string[];

const lastNotice = (): unknown => (Notice as unknown as { last: { message: unknown } | null }).last?.message;

const appWith = (exportTextFile?: ExportTextFile): App =>
	({ vault: { adapter: exportTextFile ? { exportTextFile } : {} } }) as unknown as App;

/** Obsidian on a phone, with its own way to save a file. */
const newer = (): App => appWith(async (text, filename) => void handed.push(`Obsidian: ${filename} = ${text}`));

beforeEach(() => {
	handed = [];
	(Notice as unknown as { last: Notice | null }).last = null;
	mock.method(URL, "createObjectURL", () => "blob:1");
	const create = globalThis.createEl;
	mock.method(globalThis, "createEl", (tag: "a") => {
		const link = create(tag);
		link.click = () => void handed.push(`download: ${link.download}`);
		return link;
	});
});
afterEach(() => {
	Platform.isMobileApp = false;
	mock.restoreAll();
});

describe("a text file for the user", () => {
	it("is a download on a computer, also when Obsidian has its own way", async () => {
		assert.strictEqual(await downloadText(newer(), "text", "a.md"), true);
		assert.deepStrictEqual(handed, ["download: a.md"]);
	});

	it("goes through Obsidian on a phone, where a download does nothing", async () => {
		Platform.isMobileApp = true;
		assert.strictEqual(await downloadText(newer(), "text", "a.md"), true);
		assert.deepStrictEqual(handed, ["Obsidian: a.md = text"]);
		assert.strictEqual(lastNotice(), undefined);
	});

	it("tells the user when Obsidian on the phone is too old for it", async () => {
		Platform.isMobileApp = true;
		assert.strictEqual(await downloadText(appWith(), "text", "a.md"), false);
		assert.deepStrictEqual(handed, []);
		assert.strictEqual(lastNotice(), t("notice.fileNotSaved"));
	});

	it("tells the user when the phone cannot open the file, and writes the reason to the console", async () => {
		Platform.isMobileApp = true;
		const reason = new Error("no app for this file");
		const warn = mock.method(console, "warn", () => {});
		assert.strictEqual(
			await downloadText(
				appWith(() => Promise.reject(reason)),
				"text",
				"a.md",
			),
			false,
		);
		assert.strictEqual(lastNotice(), t("notice.fileNotSaved"));
		assert.strictEqual(warn.mock.calls[0]?.arguments[1], reason);
	});
});
