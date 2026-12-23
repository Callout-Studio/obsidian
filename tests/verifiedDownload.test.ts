/**
 * tests/verifiedDownload.test.ts — what icon packs and translations share: a
 * file is fetched, believed only when it is exactly the expected one, and kept
 * in the plugin's folder.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import type { App, PluginManifest } from "obsidian";
import { PluginCacheFolder } from "../src/utils/PluginCacheFolder";
import { TaskScope } from "../src/utils/TaskScope";
import { downloadVerified, isExactText, type VerifiedDownload } from "../src/utils/verifiedDownload";

(globalThis as { window?: unknown }).window = globalThis;

const TEXT = '{"name":"שלום"}';
const expected = { bytes: Buffer.byteLength(TEXT), sha256: createHash("sha256").update(TEXT).digest("hex") };

const download = (scope: TaskScope, over: Partial<VerifiedDownload> = {}): Promise<string | null> =>
	downloadVerified(scope, {
		label: "test file",
		urls: ["first", "second"],
		expected,
		timeoutMs: 1000,
		request: () => Promise.resolve({ text: TEXT }),
		accept: () => true,
		...over,
	});

describe("isExactText", () => {
	it("compares the bytes, not the characters", async () => {
		assert.equal(await isExactText(TEXT, expected), true);
		assert.equal(await isExactText(TEXT.replace("ש", "s"), expected), false);
		assert.equal(await isExactText(TEXT.replace("name", "nama"), expected), false);
		assert.equal(await isExactText(TEXT, { ...expected, bytes: expected.bytes + 1 }), false);
	});
});

describe("downloadVerified", () => {
	it("stops at the first address that has the right file", async () => {
		const asked: string[] = [];
		const request = (url: string) => {
			asked.push(url);
			return Promise.resolve({ text: TEXT });
		};
		assert.equal(await download(new TaskScope(), { request }), TEXT);
		assert.deepEqual(asked, ["first"]);
	});

	it("goes on to the next address after an error, a wrong file, or a file the caller refuses", async () => {
		const bad: Record<string, Partial<VerifiedDownload>> = {
			error: {
				request: (url) =>
					url === "first" ? Promise.reject(new Error("offline")) : Promise.resolve({ text: TEXT }),
			},
			wrong: { request: (url) => Promise.resolve({ text: url === "first" ? "<html>" : TEXT }) },
			refused: { accept: (_text, url) => url === "second" },
		};
		for (const [name, over] of Object.entries(bad)) assert.equal(await download(new TaskScope(), over), TEXT, name);
	});

	it("never shows the caller a file that is not the expected one", async () => {
		const shown: string[] = [];
		const result = await download(new TaskScope(), {
			request: () => Promise.resolve({ text: "<html>" }),
			accept: (text) => shown.push(text) > 0,
		});
		assert.equal(result, null);
		assert.deepEqual(shown, []);
	});

	it("gives up on an address that does not answer in time", async () => {
		const request = (url: string) =>
			url === "first" ? new Promise<never>(() => {}) : Promise.resolve({ text: TEXT });
		assert.equal(await download(new TaskScope(), { request, timeoutMs: 5 }), TEXT);
	});

	it("ends at once when the scope is destroyed, and asks nobody else", async () => {
		const scope = new TaskScope();
		const asked: string[] = [];
		const pending = download(scope, {
			request: (url) => {
				asked.push(url);
				return new Promise<never>(() => {});
			},
		});
		scope.destroy();
		assert.equal(await pending, null);
		assert.equal(await download(scope), null);
		assert.deepEqual(asked, ["first"]);
	});
});

describe("PluginCacheFolder", () => {
	const folder = (adapter: object, manifestDir?: string) => {
		const scope = new TaskScope();
		let failures = 0;
		const app = { vault: { configDir: ".config", adapter } } as unknown as App;
		const manifest = { id: "callout-studio", dir: manifestDir } as PluginManifest;
		const cache = new PluginCacheFolder({ app, manifest }, "things", scope, () => failures++);
		return { cache, scope, failures: () => failures };
	};

	it("is inside the plugin's folder, also when the manifest does not say where that is", () => {
		assert.equal(folder({}, "somewhere/plugin").cache.path("a.json"), "somewhere/plugin/things/a.json");
		assert.equal(folder({}).cache.path("a.json"), ".config/plugins/callout-studio/things/a.json");
	});

	it("makes the folder once and writes the file", async () => {
		const calls: string[] = [];
		const made = new Set<string>();
		const { cache } = folder({
			exists: (path: string) => Promise.resolve(made.has(path)),
			mkdir: (path: string) => (calls.push(`mkdir ${path}`), made.add(path), Promise.resolve()),
			write: (path: string, text: string) => (calls.push(`write ${path} ${text}`), Promise.resolve()),
		});
		assert.equal(await cache.write("a.json", "A"), true);
		assert.equal(await cache.write("b.json", "B"), true);
		const dir = ".config/plugins/callout-studio/things";
		assert.deepEqual(calls, [`mkdir ${dir}`, `write ${dir}/a.json A`, `write ${dir}/b.json B`]);
	});

	it("reports a disk that cannot be written to once, and never after it was destroyed", async () => {
		const broken = { exists: () => Promise.reject(new Error("read-only")) };
		const one = folder(broken);
		assert.equal(await one.cache.write("a.json", "A"), false);
		assert.equal(await one.cache.write("b.json", "B"), false);
		assert.equal(one.failures(), 1);

		const two = folder(broken);
		const pending = two.cache.write("a.json", "A");
		two.scope.destroy();
		assert.equal(await pending, false);
		assert.equal(two.failures(), 0);
	});
});
