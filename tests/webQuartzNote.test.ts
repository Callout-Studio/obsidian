/**
 * tests/webQuartzNote.test.ts — the words at the top of the Quartz note, and
 * what changing them must not disturb.
 *
 * The note gained a callout after 3.1.0 that says to move it where a site is
 * built from one folder of the vault (issue #94). Words in a note that is
 * already in users' vaults, already synced between their devices and already
 * read by a plugin on their sites are not free to change:
 *
 * - **An update rewrites the words and nothing else.** The data a site reads,
 *   the note's properties, its name and its place all stay.
 * - **No two devices trade wordings**, updated or not.
 * - **The Quartz plugin reads either wording alike**, since it reads only the
 *   data block, so no release of it is needed.
 * - **Following the new words works**: a note moved into the one folder a site
 *   is built from is found by Callout Studio and by the site's build.
 *
 * A device on 3.1.0 here is this build with that version's words put back
 * ({@link onRelease31}). The last suite runs the plugin over a real folder on
 * disk, with a real link as its content folder.
 */
import assert from "node:assert";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import nodePath from "node:path";
import { describe, it } from "node:test";
// Listed first among the project imports: it installs the DOM globals before
// anything under test loads (see tests/support/fakeDom.ts).
import "./support/fakeDom";
import { installFakeDomParser } from "./support/fakeDomParser";
import type { App } from "obsidian";
import { CSSInjector } from "../src/manager/CSSInjector";
import type { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { sha256 } from "../src/manager/cssSnippetFile";
import { WebAutoUpdate } from "../src/manager/web/autoUpdate";
import { QUARTZ_NOTE_NAME, WEB_TARGET_IDS, type WebTargetId } from "../src/manager/web/targets";
import type { WebExportPlugin } from "../src/manager/web/webData";
import { exportWebTarget, webTargetStatus } from "../src/manager/web/writeTarget";
import * as core from "../src/web/core";
import type { HastNode } from "../src/web/static/hastBridge";
import { quartz, type QuartzNode } from "../src/web/static/quartz";
import { QUARTZ_NOTE, QUARTZ_NOTE_KEY } from "../src/web/static/quartzNote";
import { noteFenceRe, readNoteBody, splitFrontmatter } from "../src/web/static/webNote";
import { definition } from "./support/cssInjectorHarness";
import { readingHarness } from "./support/readingHarness";
import { webFileMemory } from "./support/webFileMemory";

installFakeDomParser();

/** What 3.1.0 wrote above the data. */
const WORDS_31: readonly string[] = [
	"# READ THIS",
	"",
	"> [!question] What does this file contain?",
	"> This file holds all the settings and styles for your callouts so the Callout Studio Quartz plugin can display them properly on your site.",
	">",
	"> It updates automatically whenever you add, edit, or delete a callout. Your next build picks it up. If a plugin such as Quartz Syncer publishes your notes, publish this note again after a change. You might need to do a hard refresh in your browser.",
	"",
	"> [!failure] What not to do",
	"> - **Don't remove `draft: true` from Properties.** It keeps this page off your site. Don't worry - visitors won't see it.",
	"> - **Don't delete or change `callout-studio-quartz` in Properties**, and don't use it in any other files.",
	"> - **Don't edit this file directly.** There's no point, as Callout Studio overwrites everything here the next time Obsidian starts or you change a callout.",
	"",
	"> [!success] What you can do",
	"> - Rename this file to whatever you like.",
	"> - Move it to any folder that is published to your site.",
];

const MOVE_TITLE = "> [!warning] Is your site built from only one folder of your vault?";
const MOVE_TEXT =
	"> Then move this file into that folder, or your site won't get your callout styles. You only need to do this once.";

/** Run `work` as 3.1.0 would: with the words it wrote. */
async function onRelease31<T>(work: () => Promise<T>): Promise<T> {
	const kind = QUARTZ_NOTE as { intro: readonly string[] };
	const now = kind.intro;
	kind.intro = WORDS_31;
	try {
		return await work();
	} finally {
		kind.intro = now;
	}
}

/* --- A device -------------------------------------------------------------- */

interface Device {
	app: App;
	plugin: WebExportPlugin;
	disk: Map<string, string>;
	/** Every path written, in order. */
	writes: string[];
	auto: WebAutoUpdate;
}

function device(): Device {
	const { registry } = readingHarness();
	mine(registry);
	const disk = new Map<string, string>();
	const writes: string[] = [];
	const folders = new Set<string>();
	const app = {
		vault: {
			configDir: ".obsidian",
			getMarkdownFiles: () => [...disk.keys()].filter((path) => path.endsWith(".md")).map((path) => ({ path })),
			adapter: {
				exists: (path: string): Promise<boolean> =>
					Promise.resolve(
						disk.has(path) ||
							folders.has(path) ||
							[...disk.keys()].some((file) => file.startsWith(`${path}/`)),
					),
				read: (path: string): Promise<string> => Promise.resolve(disk.get(path) ?? ""),
				write(path: string, data: string): Promise<void> {
					writes.push(path);
					disk.set(path, data);
					return Promise.resolve();
				},
				mkdir(path: string): Promise<void> {
					folders.add(path);
					return Promise.resolve();
				},
			},
		},
		metadataCache: {
			getFileCache: (file: { path: string }) =>
				new RegExp(`^${QUARTZ_NOTE_KEY}:`, "m").test(
					splitFrontmatter(disk.get(file.path) ?? "").frontmatter ?? "",
				)
					? { frontmatter: { [QUARTZ_NOTE_KEY]: 1 } }
					: {},
		},
	} as unknown as App;
	const plugin: WebExportPlugin = {
		registry,
		cssInjector: new CSSInjector(app, registry),
		webFiles: webFileMemory(),
	};
	return { app, plugin, disk, writes, auto: new WebAutoUpdate(app, plugin) };
}

function mine(registry: CalloutRegistry): void {
	registry.add(definition({ id: "recipe", displayName: "Recipe", colorLight: "#00aa55", colorDark: "#55ffaa" }));
}

const writeByHand = async (d: Device, targets: readonly WebTargetId[] = ["quartz"]): Promise<void> => {
	for (const target of targets) {
		const outcome = await exportWebTarget(d.app, d.plugin, target, {
			confirmOverwrite: () => Promise.resolve(true),
		});
		assert.strictEqual(outcome.status, "written", target);
	}
};

/** One automatic refresh — what a start does. The paths it rewrote. */
async function refresh(d: Device): Promise<string[]> {
	const before = d.writes.length;
	await d.auto.catchUp();
	return d.writes.slice(before);
}

/** The sync service: every file of `from` reaches `to` as it is. */
function sync(from: Device, to: Device): void {
	for (const [path, text] of from.disk) to.disk.set(path, text);
}

const recolour = (d: Device, colour: string): void => {
	d.plugin.registry.update("recipe", { colorLight: colour });
};

const status = (d: Device) => webTargetStatus(d.app, d.plugin, "quartz");

/** A note in its parts. */
function parts(text: string): { frontmatter: string; words: string; json: string; fingerprint: string } {
	const { frontmatter, body } = splitFrontmatter(text);
	const data = readNoteBody(QUARTZ_NOTE_KEY, body);
	assert.ok(data, "the note holds data that reads back");
	return { frontmatter: frontmatter ?? "", words: body.slice(0, body.indexOf(`\`\`\`${QUARTZ_NOTE_KEY}`)), ...data };
}

const noteAt = (d: Device, path = QUARTZ_NOTE_NAME): string => d.disk.get(path) ?? "";
const says31 = (text: string): boolean => parts(text).words === `${WORDS_31.join("\n")}\n\n`;
const saysNow = (text: string): boolean => parts(text).words === `${QUARTZ_NOTE.intro.join("\n")}\n\n`;

/* --- The words ------------------------------------------------------------- */

describe("the words of the Quartz note", () => {
	it("ask second whether the site is built from one folder, and say to move the note there", () => {
		const intro = QUARTZ_NOTE.intro;
		const kinds = intro.map((line) => /^> \[!(\w+)\]/.exec(line)?.[1]).filter(Boolean);
		assert.deepStrictEqual(kinds, ["question", "warning", "failure", "success"]);
		const at = intro.indexOf(MOVE_TITLE);
		assert.deepStrictEqual(intro.slice(at - 1, at + 3), ["", MOVE_TITLE, MOVE_TEXT, ""], "a callout of its own");
	});

	it("hold nothing that could be taken for the data's code block", () => {
		const opener = noteFenceRe(QUARTZ_NOTE_KEY);
		for (const line of QUARTZ_NOTE.intro) {
			assert.ok(!opener.test(line) && !/^\s*(```|~~~)/.test(line), line);
		}
	});

	it("are in a new note, above data its fingerprint vouches for", async () => {
		const d = device();
		await writeByHand(d);
		const note = parts(noteAt(d));
		assert.ok(saysNow(noteAt(d)));
		assert.strictEqual(note.fingerprint, await sha256(note.json));
	});
});

/* --- An update from 3.1.0 -------------------------------------------------- */

describe("a note written with the 3.1.0 words, after an update", () => {
	it("gets the new words once, with the same data and the same properties", async () => {
		const d = device();
		await onRelease31(() => writeByHand(d));
		const old = noteAt(d);
		assert.ok(await onRelease31(async () => says31(old)));

		assert.strictEqual(await status(d), "stale");
		assert.deepStrictEqual(await refresh(d), [QUARTZ_NOTE_NAME]);
		const updated = noteAt(d);
		assert.ok(saysNow(updated));
		assert.strictEqual(parts(updated).frontmatter, parts(old).frontmatter);
		assert.strictEqual(parts(updated).json, parts(old).json);
		assert.strictEqual(parts(updated).fingerprint, parts(old).fingerprint);
		assert.strictEqual(await status(d), "current");
		for (let start = 0; start < 3; start++) assert.deepStrictEqual(await refresh(d), [], `start ${start}`);
		assert.deepStrictEqual([...d.disk.keys()], [QUARTZ_NOTE_NAME]);
	});

	it("is rewritten where the user moved it, under the name and the properties they gave it", async () => {
		const d = device();
		await onRelease31(() => writeByHand(d));
		const moved = "atlas/callouts/My callouts.md";
		const properties = `---\ndraft: true\ntags: [site]\n${QUARTZ_NOTE_KEY}: 1\npublish: deny\n---\n`;
		d.disk.set(moved, noteAt(d).replace(parts(noteAt(d)).frontmatter, properties));
		d.disk.delete(QUARTZ_NOTE_NAME);

		assert.deepStrictEqual(await refresh(d), [moved]);
		assert.ok(saysNow(noteAt(d, moved)));
		assert.strictEqual(parts(noteAt(d, moved)).frontmatter, properties);

		// And it is the note that follows the callouts from then on.
		const before = parts(noteAt(d, moved)).json;
		recolour(d, "#123456");
		assert.deepStrictEqual(await refresh(d), [moved]);
		assert.notStrictEqual(parts(noteAt(d, moved)).json, before);
		assert.ok(parts(noteAt(d, moved)).json.includes("#123456"));
		assert.deepStrictEqual([...d.disk.keys()], [moved], "no second note at the usual path");
	});

	it("is the only file of any service that the update touches", async () => {
		const d = device();
		await onRelease31(() => writeByHand(d, WEB_TARGET_IDS));
		const before = new Map(d.disk);
		assert.deepStrictEqual(await refresh(d), [QUARTZ_NOTE_NAME]);
		for (const [path, text] of before) {
			if (path !== QUARTZ_NOTE_NAME) assert.strictEqual(d.disk.get(path), text, path);
		}
		assert.strictEqual(d.disk.size, before.size);
	});

	it("is left as it is by an updated device that only received it", async () => {
		const wrote = device();
		const received = device();
		await onRelease31(() => writeByHand(wrote));
		sync(wrote, received);
		for (let start = 0; start < 3; start++) assert.deepStrictEqual(await refresh(received), [], `start ${start}`);
		assert.strictEqual(noteAt(received), noteAt(wrote));
		assert.strictEqual(await status(received), "current", "the site reads the same data from it");
	});

	it("comes out the same from two updated devices that both answered for it", async () => {
		const a = device();
		const b = device();
		await onRelease31(async () => {
			await writeByHand(a);
			sync(a, b);
			await refresh(b); // finds it identical, and answers for it from then on
		});
		// Both update, and both start before either one's note has arrived.
		assert.deepStrictEqual(await refresh(a), [QUARTZ_NOTE_NAME]);
		assert.deepStrictEqual(await refresh(b), [QUARTZ_NOTE_NAME]);
		assert.strictEqual(noteAt(a), noteAt(b), "what a sync service then finds is no change at all");
		sync(a, b);
		assert.deepStrictEqual(await refresh(a), []);
		assert.deepStrictEqual(await refresh(b), []);
	});

	it("is not traded back and forth with a device still on 3.1.0", async () => {
		const updated = device();
		const behind = device();
		await onRelease31(async () => {
			await writeByHand(updated);
			sync(updated, behind);
			assert.deepStrictEqual(await refresh(behind), []);
		});
		assert.deepStrictEqual(await refresh(updated), [QUARTZ_NOTE_NAME]);
		sync(updated, behind);
		const written = noteAt(updated);
		for (let round = 0; round < 3; round++) {
			assert.deepStrictEqual(await onRelease31(() => refresh(behind)), [], `3.1.0, round ${round}`);
			sync(behind, updated);
			assert.deepStrictEqual(await refresh(updated), [], `updated, round ${round}`);
			sync(updated, behind);
		}
		assert.strictEqual(noteAt(behind), written);
	});

	it("still carries a change of callouts made on a device that is still on 3.1.0", async () => {
		const updated = device();
		const behind = device();
		await onRelease31(async () => {
			await writeByHand(updated);
			sync(updated, behind);
			await refresh(behind);
		});
		await refresh(updated);
		sync(updated, behind);

		recolour(behind, "#123456");
		assert.deepStrictEqual(await onRelease31(() => refresh(behind)), [QUARTZ_NOTE_NAME]);
		assert.ok(parts(noteAt(behind)).json.includes("#123456"));
		// Its words are that version's until the updated device next has news.
		sync(behind, updated);
		recolour(updated, "#123456");
		assert.deepStrictEqual(await refresh(updated), [], "the same data: nothing to write");
		recolour(updated, "#654321");
		assert.deepStrictEqual(await refresh(updated), [QUARTZ_NOTE_NAME]);
		assert.ok(saysNow(noteAt(updated)));
	});
});

/* --- A site built from one folder of the vault ----------------------------- */

interface Build {
	drawn: boolean;
	css: unknown[];
	log: string[];
}

/** What the Quartz plugin does with the content folder at `directory`, on the real disk. */
function build(directory: string): Build {
	const node = { fs, path: nodePath, crypto: { createHash } } as unknown as QuartzNode;
	const heading: HastNode = { type: "element", tagName: "h2", properties: {}, children: [] };
	heading.children = [{ type: "text", value: "[!recipe] Soup" }];
	const log: string[] = [];
	const warn = console.warn;
	console.warn = (...args: unknown[]) => log.push(args.map(String).join(" "));
	try {
		const plugin = quartz(core, node)();
		const ctx = { argv: { directory } };
		for (const attach of plugin.htmlPlugins(ctx)) {
			attach()({ type: "root", children: [heading] }, { data: { relativePath: "soup.md" } });
		}
		const css = plugin.externalResources(ctx).additionalHead;
		return { drawn: JSON.stringify(heading.properties).includes("cs-heading-callout"), css, log };
	} finally {
		console.warn = warn;
	}
}

/** A vault with an `atlas` folder, and a site beside it whose `content` is a link to that folder. */
function withSite(run: (vault: string, content: string) => void): void {
	const root = fs.mkdtempSync(nodePath.join(os.tmpdir(), "cs-quartz-"));
	try {
		const vault = nodePath.join(root, "vault");
		const content = nodePath.join(root, "site", "content");
		fs.mkdirSync(nodePath.join(vault, "atlas", "callouts"), { recursive: true });
		fs.mkdirSync(nodePath.dirname(content));
		fs.symlinkSync(nodePath.join(vault, "atlas"), content, "junction");
		fs.writeFileSync(nodePath.join(vault, "atlas", "soup.md"), "## [!recipe] Soup\n");
		run(vault, content);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
}

describe("a site built from one folder of the vault", () => {
	it("never sees the note at the top of the vault, and says so", async () => {
		const d = device();
		await writeByHand(d);
		withSite((vault, content) => {
			fs.writeFileSync(nodePath.join(vault, QUARTZ_NOTE_NAME), noteAt(d));
			const built = build(content);
			assert.ok(!built.drawn);
			assert.deepStrictEqual(built.css, []);
			assert.match(built.log.join("\n"), /No note with Callout Studio's callouts was found/);
		});
	});

	it("draws once the note is moved into that folder, with the old words or the new", async () => {
		const now = device();
		const then = device();
		await writeByHand(now);
		await onRelease31(() => writeByHand(then));
		assert.notStrictEqual(noteAt(now), noteAt(then));

		const builds = [noteAt(now), noteAt(then)].map((note) => {
			let built: Build | undefined;
			withSite((vault, content) => {
				fs.writeFileSync(nodePath.join(vault, "atlas", "callouts", QUARTZ_NOTE_NAME), note);
				built = build(content);
			});
			assert.ok(built?.drawn);
			assert.deepStrictEqual(built.log, []);
			return built;
		});
		assert.strictEqual(builds[0]?.css.length, 1);
		assert.deepStrictEqual(builds[0]?.css, builds[1]?.css);
	});
});
