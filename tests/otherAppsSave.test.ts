/**
 * tests/otherAppsSave.test.ts — saving the two files for other apps
 * (`src/manager/otherApps/save.ts`): what is offered for download, under which
 * name, and what the user is told.
 */
import assert from "node:assert";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import "./support/fakeDom";
import { MarkdownView, Menu, Notice, Platform, TFile, type App } from "obsidian";
import { t } from "../src/i18n";
import { registerNoteCopyMenu, saveNoteCopy, saveOtherAppsStylesheet } from "../src/manager/otherApps/save";
import type { DrawnBlock } from "../src/utils/blockStyleChoice";
import { harness } from "./support/cssInjectorHarness";
import type { MenuItemRecord } from "./support/obsidianStub";

interface Offered {
	name: string;
	type: string;
	text: string;
}

/** The files that were handed to the download dialog since the last call. */
let offered: () => Promise<Offered[]>;

beforeEach(() => {
	const blobs: Blob[] = [];
	const names: string[] = [];
	mock.method(URL, "createObjectURL", (blob: Blob) => `blob:${blobs.push(blob)}`);
	const create = globalThis.createEl;
	mock.method(globalThis, "createEl", (tag: "a") => {
		const link = create(tag);
		link.click = () => void names.push(link.download);
		return link;
	});
	(Notice as unknown as { last: Notice | null }).last = null;
	offered = async () => {
		const files = names.splice(0).map((name, i) => ({ name, blob: blobs[i] }));
		blobs.length = 0;
		return Promise.all(
			files.map(async ({ name, blob }) => ({ name, type: blob?.type ?? "", text: (await blob?.text()) ?? "" })),
		);
	};
});
afterEach(() => {
	Platform.isMobileApp = false;
	mock.restoreAll();
});

const lastNotice = (): unknown => (Notice as unknown as { last: { message: unknown } | null }).last?.message;

function note(path: string): TFile {
	const name = path.slice(path.lastIndexOf("/") + 1);
	const [, basename = "", extension = ""] = /^(.*)\.(\w+)$/.exec(name) ?? [];
	return Object.assign(new TFile(), { path, name, basename, extension });
}

/** How Obsidian draws a block callout in this vault. */
const DRAWN: DrawnBlock = {
	radius: 8,
	aligned: true,
	padding: { top: 16, end: 16, bottom: 16, start: 16 },
	line: { width: 1, opacity: 0.05 },
};

interface World {
	saved?: string;
	open?: { file: TFile; text: string; loading?: boolean }[];
}

/** The plugin, in a vault whose notes all hold `saved`, with some of them open in a tab that has `text`. */
function plugin({ saved = "", open = [] }: World = {}) {
	const written = new Map<TFile, string>();
	type FileMenu = (menu: Menu, file: unknown) => void;
	const listeners: FileMenu[] = [];
	const app = {
		vault: { read: async (file: TFile) => written.get(file) ?? saved, adapter: {} },
		workspace: {
			getLeavesOfType: () => [
				{ view: {} },
				...open.map(({ file, text, loading }) => ({
					view: Object.assign(new MarkdownView(undefined as never), {
						file,
						getViewData: () => text,
						// As in Obsidian: a tab that is still opening its note has nothing to write.
						save: async () => void (loading || written.set(file, text)),
					}),
				})),
			],
			on: (_event: "file-menu", listener: FileMenu) => listeners.push(listener),
		},
	} as unknown as App;
	const host = { ...harness(app), app, registerEvent: () => {} };
	const menuOf = (file: unknown): readonly MenuItemRecord[] => {
		const menu = new Menu();
		for (const listener of listeners) listener(menu, file);
		return (menu as unknown as { items: MenuItemRecord[] }).items;
	};
	return {
		host: { ...host, cssInjector: host.injector } as unknown as Parameters<typeof registerNoteCopyMenu>[0],
		menuOf,
		written,
	};
}

describe("the CSS for other apps", () => {
	it("is offered as one CSS file that says what it is for and names the command", async () => {
		await saveOtherAppsStylesheet(plugin().host, DRAWN);
		const [file, ...others] = await offered();
		assert.deepStrictEqual(others, []);
		assert.strictEqual(file?.name, "callout-studio-other-apps.css");
		assert.strictEqual(file.type, "text/css");
		assert.ok(file.text.startsWith("/*\n * Your callouts for apps other than Obsidian"));
		assert.ok(file.text.includes('"Save a copy for other apps"'));
		// Every callout of a new install, also the ones that nobody changed.
		for (const id of ["note", "tip", "bug"]) assert.ok(file.text.includes(`#callout:${id}+`), id);
		assert.ok(file.text.includes("border-radius: 8px;"), "the corners of this vault");
	});

	it("is the same file every time while nothing changed", async () => {
		const { host } = plugin();
		await saveOtherAppsStylesheet(host, DRAWN);
		await saveOtherAppsStylesheet(host, DRAWN);
		const [first, second] = await offered();
		assert.strictEqual(first?.text, second?.text);
	});
});

describe("a copy of a note for other apps", () => {
	const file = note("folder/My note.md");

	it("is offered under a name that cannot replace the note, and says that the app needs the CSS", async () => {
		await saveNoteCopy(plugin({ saved: "# [!tip] Title\n" }).host, file);
		assert.deepStrictEqual(await offered(), [
			{
				name: `${t("noteCopy.fileName", { name: "My note" })}.md`,
				type: "text/markdown",
				text: '# [!tip] Title\n\n[!tip]: #callout:tip+heading "Tip"\n',
			},
		]);
		assert.strictEqual(
			lastNotice(),
			t("notice.noteCopyNeedsCss", { export: t("settings.exportTitle"), format: t("export.formatOtherApps") }),
		);
	});

	it("has what is on the screen, also before Obsidian wrote it to the file", async () => {
		const open = [
			{ file: note("Other.md"), text: "[!bug]" },
			{ file, text: "[!note]" },
		];
		const { host, written } = plugin({ saved: "[!tip]", open });
		await saveNoteCopy(host, file);
		const [copy] = await offered();
		assert.match(copy?.text ?? "", /^\[!note\]\n/);
		// And no other note is written for it.
		assert.deepStrictEqual([...written.keys()], [file]);
	});

	it("has the note's own text while its tab still shows the note before it", async () => {
		const open = [{ file, text: "[!bug] of another note", loading: true }];
		await saveNoteCopy(plugin({ saved: "[!tip]", open }).host, file);
		assert.match((await offered())[0]?.text ?? "", /^\[!tip\]\n/);
	});

	it("is not offered for a note without callouts, and the user hears why", async () => {
		await saveNoteCopy(plugin({ saved: "Text.\n" }).host, file);
		assert.deepStrictEqual(await offered(), []);
		assert.strictEqual(lastNotice(), t("notice.noteCopyNoCallouts"));
	});

	it("does not speak of the CSS when the copy itself could not be saved", async () => {
		// A phone with an Obsidian that has no way to save a file.
		Platform.isMobileApp = true;
		await saveNoteCopy(plugin({ saved: "[!tip]" }).host, file);
		assert.deepStrictEqual(await offered(), []);
		assert.strictEqual(lastNotice(), t("notice.fileNotSaved"));
	});

	it("tells the user when the note cannot be read, and writes the reason to the console", async () => {
		const { host } = plugin();
		const gone = new Error("gone");
		host.app.vault.read = () => Promise.reject(gone);
		const warn = mock.method(console, "warn", () => {});
		await saveNoteCopy(host, file);
		assert.deepStrictEqual(await offered(), []);
		assert.strictEqual(lastNotice(), t("notice.noteCopyFailed"));
		assert.strictEqual(warn.mock.calls[0]?.arguments[1], gone);
	});
});

describe("the item in the menu of a note", () => {
	it("saves a copy of the note whose menu it is", async () => {
		const { host, menuOf } = plugin({ saved: "[!tip]" });
		registerNoteCopyMenu(host, () => true);
		const [item, ...others] = menuOf(note("A.md"));
		assert.deepStrictEqual(others, []);
		assert.strictEqual(item?.title, t("cmd.saveNoteCopy"));
		assert.strictEqual(item.section, "action");
		item.click?.();
		await new Promise((resolve) => setImmediate(resolve));
		assert.strictEqual((await offered())[0]?.name, `${t("noteCopy.fileName", { name: "A" })}.md`);
	});

	it("is not in the menu of a folder or of another kind of file, or when the command is turned off", () => {
		let on = true;
		const { host, menuOf } = plugin();
		registerNoteCopyMenu(host, () => on);
		assert.strictEqual(menuOf(note("A.md")).length, 1);
		for (const other of [{ path: "folder" }, note("Drawing.canvas"), note("Picture.png")]) {
			assert.deepStrictEqual(menuOf(other), []);
		}
		on = false;
		assert.deepStrictEqual(menuOf(note("A.md")), []);
	});
});
