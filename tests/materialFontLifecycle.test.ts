import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import type { App, PluginManifest } from "obsidian";
import { installFakeDom, FakeDocument } from "./support/fakeDom";
import { clearMaterialFontStore, materialFontStore, setMaterialFontStore } from "../src/icons/materialFontStore";
import {
	ensureMaterialFontLoaded,
	isMaterialFontReady,
	resetMaterialFontLoader,
	startMaterialFontLoader,
	stopMaterialFontLoader,
} from "../src/icons/packs/materialFont";

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const bytes = new Uint8Array([0x77, 0x4f, 0x46, 0x32]).buffer;
const family = "Material Symbols Outlined";
const globals = globalThis as {
	FontFace?: unknown;
	__CS_REQUEST_URL__?: (url: string) => Promise<{ text: string; arrayBuffer: ArrayBuffer }>;
};
const originalFontFace = globals.FontFace;
let dom: ReturnType<typeof installFakeDom>;
let loadFace: () => Promise<void>;
let constructed: TestFontFace[];
let fonts: Set<TestFontFace> & { load: () => Promise<TestFontFace[]> };
let store: NonNullable<ReturnType<typeof materialFontStore>>;
let writes: ArrayBuffer[];

class TestFontFace {
	status = "unloaded";
	constructor(readonly family: string) {
		constructed.push(this);
	}
	async load(): Promise<this> {
		await loadFace();
		this.status = "loaded";
		return this;
	}
}
function setFonts(doc: FakeDocument) {
	const set = Object.assign(new Set<TestFontFace>(), { load: mock.fn(async (): Promise<TestFontFace[]> => []) });
	Object.defineProperty(doc, "fonts", { value: set, configurable: true });
	return set;
}
const STYLESHEET = "src: url(https://fonts.gstatic.com/s/material.woff2) format('woff2');";
const FONT_URL = "https://fonts.gstatic.com/s/material.woff2";

/** Serve Google's two answers: the stylesheet naming the file, then the file. */
function serveGoogle(): string[] {
	const requested: string[] = [];
	globals.__CS_REQUEST_URL__ = async (url) => {
		requested.push(url);
		return url === FONT_URL
			? { text: "", arrayBuffer: bytes }
			: { text: STYLESHEET, arrayBuffer: new ArrayBuffer(0) };
	};
	return requested;
}

beforeEach(() => {
	dom = installFakeDom();
	loadFace = async () => {};
	constructed = [];
	writes = [];
	globals.FontFace = TestFontFace;
	delete globals.__CS_REQUEST_URL__;
	fonts = setFonts(dom.document);
	setMaterialFontStore(
		{ vault: { adapter: {}, configDir: ".obsidian" } } as unknown as App,
		{ id: "callout-studio" } as PluginManifest,
	);
	store = materialFontStore()!;
	mock.method(store, "read", async () => null);
	mock.method(store, "has", async () => false);
	mock.method(store, "write", async (_family: string, data: ArrayBuffer) => {
		writes.push(data);
	});
	startMaterialFontLoader();
});
afterEach(() => {
	stopMaterialFontLoader();
	clearMaterialFontStore();
	mock.restoreAll();
	delete globals.__CS_REQUEST_URL__;
	globals.FontFace = originalFontFace;
	dom.restore();
});

describe("Material font loader lifetime", () => {
	it("stops a pending cache read without creating a face or starting a download", async () => {
		const requested = serveGoogle();
		const read = deferred<ArrayBuffer | null>();
		mock.method(store, "read", () => read.promise);
		const pending = ensureMaterialFontLoaded("outlined");
		stopMaterialFontLoader();
		assert.equal(await pending, "failed");
		read.resolve(bytes);
		await tick();
		assert.equal(constructed.length, 0);
		assert.deepEqual(requested, []);
		assert.equal(await ensureMaterialFontLoaded("outlined"), "failed");
	});

	it("does not register a FontFace whose load finishes after disable", async () => {
		const face = deferred<void>();
		loadFace = () => face.promise;
		mock.method(store, "read", async () => bytes);
		const pending = ensureMaterialFontLoaded("outlined");
		await tick();
		assert.equal(constructed.length, 1);
		stopMaterialFontLoader();
		assert.equal(await pending, "failed");
		face.resolve();
		await tick();
		assert.equal(fonts.size, 0);
	});

	it("removes owned cached faces from every document and preserves unrelated ones", async () => {
		mock.method(store, "read", async () => bytes);
		const other = new TestFontFace("Another Plugin Font");
		other.status = "loaded";
		fonts.add(other);
		const popout = new FakeDocument();
		const popoutFonts = setFonts(popout);
		assert.equal(await ensureMaterialFontLoaded("outlined"), "ready");
		assert.equal(await ensureMaterialFontLoaded("rounded", { doc: popout as unknown as Document }), "ready");
		stopMaterialFontLoader();
		assert.deepEqual([...fonts], [other]);
		assert.equal(popoutFonts.size, 0);
		assert.equal(isMaterialFontReady("outlined"), false);
	});

	it("downloads the file the stylesheet names, adds it, and saves those same bytes", async () => {
		const requested = serveGoogle();
		assert.equal(await ensureMaterialFontLoaded("outlined"), "ready");
		await tick();
		assert.equal(requested.length, 2);
		assert.match(requested[0]!, /^https:\/\/fonts\.googleapis\.com\/css2\?family=Material\+Symbols\+Outlined:/);
		assert.equal(requested[1], FONT_URL);
		assert.deepEqual(
			[...fonts].map((face) => face.family),
			[family],
		);
		assert.deepEqual(writes, [bytes]);
		assert.equal(isMaterialFontReady("outlined"), true);
		assert.equal(dom.window.pendingTimers(), 0, "every request timer is cleared");
	});

	it("ends a request that never answers, and clears its timer", async () => {
		globals.__CS_REQUEST_URL__ = () => new Promise(() => {});
		const pending = ensureMaterialFontLoaded("outlined");
		await tick();
		assert.equal(dom.window.pendingTimers(), 1);
		dom.window.flushTimers();
		assert.equal(await pending, "failed");
		assert.equal(constructed.length, 0);
	});

	it("ignores a stylesheet that answers after disable, and clears its timer", async () => {
		const response = deferred<{ text: string; arrayBuffer: ArrayBuffer }>();
		const requested: string[] = [];
		globals.__CS_REQUEST_URL__ = (url) => {
			requested.push(url);
			return response.promise;
		};
		const pending = ensureMaterialFontLoaded("outlined");
		await tick();
		stopMaterialFontLoader();
		assert.equal(await pending, "failed");
		assert.equal(dom.window.pendingTimers(), 0);
		response.resolve({ text: STYLESHEET, arrayBuffer: new ArrayBuffer(0) });
		await tick();
		assert.equal(requested.length, 1, "the font file is never requested");
		assert.equal(constructed.length, 0);
		assert.equal(writes.length, 0);
	});

	it("removes a downloaded face on disable", async () => {
		serveGoogle();
		assert.equal(await ensureMaterialFontLoaded("outlined"), "ready");
		stopMaterialFontLoader();
		assert.equal(fonts.size, 0);
		assert.equal(isMaterialFontReady("outlined"), false);
	});

	it("starts again without an old pending memo or failure cooldown", async () => {
		const old = ensureMaterialFontLoaded("outlined");
		await tick();
		stopMaterialFontLoader();
		assert.equal(await old, "failed");
		startMaterialFontLoader();
		const requested: string[] = [];
		globals.__CS_REQUEST_URL__ = (url) => {
			requested.push(url);
			return Promise.reject(new Error("offline"));
		};
		assert.equal(await ensureMaterialFontLoaded("outlined"), "failed");
		assert.equal(requested.length, 1, "the fresh session really tried");
		resetMaterialFontLoader();
		mock.method(store, "read", async () => bytes);
		assert.equal(await ensureMaterialFontLoaded("outlined"), "ready");
	});

	it("refuses bytes from a replaced store before registering a FontFace", async () => {
		const read = deferred<ArrayBuffer | null>();
		mock.method(store, "read", () => read.promise);
		const pending = ensureMaterialFontLoaded("outlined");
		clearMaterialFontStore();
		read.resolve(bytes);
		await tick();
		assert.equal(constructed.length, 0);
		stopMaterialFontLoader();
		assert.equal(await pending, "failed");
	});
});
