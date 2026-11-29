/**
 * icons/packs/materialFont.ts — The Material Symbols webfont, for the picker grid.
 *
 * Material is the one source whose grid is drawn from a font instead of from
 * artwork. 3,870 icons across 4 styles and 7 weights is over 100,000 distinct
 * drawings, so there is nothing to bundle and nothing to bulk-download; the
 * picker renders each cell as the icon's *name* and lets a ligature in Google's
 * variable font turn it into a glyph. That makes this file the single point of
 * failure for whether the grid shows icons or shows text, which is why it is
 * this careful.
 *
 * Every rule below exists because its absence was a bug:
 *
 * - **A failure is never remembered as a success.** The previous version
 *   resolved its promise from `link.onerror`, so one transient failure was
 *   cached as "loaded" for the rest of the session. Only `ready` is memoized
 *   here; a failure clears its entry so the next call genuinely retries.
 * - **Loading is verified, not assumed.** A face counts only once its own
 *   `load()` has resolved, and "is it here?" is answered by finding a loaded
 *   face — see `isFamilyLoaded`; `doc.fonts.check()` is true even for an
 *   absent family, so it cannot be used for this.
 * - **Nothing outlives the plugin.** This loader owns and removes its
 *   FontFaces on unload, and cancels all delayed continuations.
 * - **State is per document.** `activeDocument` is the pop-out's document when
 *   one has focus, and a `FontFace` added to one document is unknown to the
 *   other, so a shared memo could report a font the window in front never got.
 * - **A hung request still ends.** A connection that never answers left the
 *   picker awaiting forever; every download now has a timeout.
 *
 * Outlined and Filled share one family (filled is that font at `FILL 1`), so
 * they share one entry here — the reason a failure always took both styles out
 * together while Rounded and Sharp, each its own family, carried on working.
 */
import type { MaterialIconStyle } from "../../types";
import { materialFontStore } from "../materialFontStore";
import { MaterialFontSession } from "./materialFontSession";
import { downloadMaterialFont } from "./materialFontDownload";

export type FontLoadResult = "ready" | "failed";

/**
 * `FontFaceSet` is `setlike` in the spec, but TypeScript's DOM lib models only
 * its query half — `add` and `delete` are missing from `lib.dom.d.ts`. Narrowed
 * here rather than cast through `any`, so the call stays type-checked; a realm
 * that genuinely lacks it throws, and `addFace` treats that as a miss.
 */
interface SetlikeFontFaceSet {
	add(font: FontFace): FontFaceSet;
	delete(font: FontFace): boolean;
}

/**
 * How long a failed family waits before the next unforced attempt.
 *
 * The picker asks each time it draws Material cells, and now that a failure
 * no longer sticks, without this a genuinely offline vault would retry on
 * each one. The Try again button passes `force` to skip the wait, because
 * that press *is* the user saying the connection changed.
 */
const FAILURE_COOLDOWN_MS = 60_000;

/** Per-document, keyed by family. Holds pending loads and successful ones. */
let loads = new WeakMap<Document, Map<string, Promise<FontLoadResult>>>();

/** When each family last failed, so the cooldown outlives the cleared memo. */
const failedAt = new Map<string, number>();
let session: MaterialFontSession | null = null;

/** Begin a fresh plugin lifetime. Safe to call again after disable/re-enable. */
export function startMaterialFontLoader(): void {
	stopMaterialFontLoader();
	session = new MaterialFontSession();
}

/** Discard font resources and retries while keeping this enabled loader usable. */
export function resetMaterialFontLoader(): void {
	startMaterialFontLoader();
}

/** Cancel waiters and remove only resources this loader registered. */
export function stopMaterialFontLoader(): void {
	const previous = session;
	session = null;
	previous?.destroy();
	loads = new WeakMap();
	failedAt.clear();
}

type FontStore = NonNullable<ReturnType<typeof materialFontStore>> & { readonly isDestroyed?: boolean };
function canUseStore(scope: MaterialFontSession, store: FontStore | null): store is FontStore {
	return scope.active && store !== null && !store.isDestroyed && materialFontStore() === store;
}

/** The CSS font-family each style renders under. */
export function materialFontFamily(style: MaterialIconStyle): string {
	switch (style) {
		case "outlined":
			return "Material Symbols Outlined";
		case "rounded":
			return "Material Symbols Rounded";
		case "sharp":
			return "Material Symbols Sharp";
		case "filled":
			// Filled is the same font at FILL 1, not a separate family.
			return "Material Symbols Outlined";
	}
}

/**
 * Whether this style's glyphs can be drawn right now.
 *
 * Cheap and synchronous, so the picker can re-check it after any await without
 * starting work — and it is the only honest answer, since a font can arrive or
 * (in a pop-out) never have arrived without this module being told.
 */
export function isMaterialFontReady(style: MaterialIconStyle, doc: Document = activeDocument): boolean {
	return session?.active === true && isFamilyLoaded(doc, materialFontFamily(style));
}

/**
 * Make a style's glyphs drawable, from disk if it has been cached and from
 * Google otherwise. Never rejects — an unreachable font must not stop the user
 * browsing — but the outcome is returned so the caller can say so on screen.
 */
export function ensureMaterialFontLoaded(
	style: MaterialIconStyle,
	opts?: { force?: boolean; doc?: Document },
): Promise<FontLoadResult> {
	const scope = session;
	if (!scope?.active) return Promise.resolve("failed");
	const family = materialFontFamily(style);
	// A caller with a surface to paint passes the document that surface is in.
	// Defaulting to `activeDocument` alone would add the font to whichever
	// window happens to have focus, which for a font added per document means
	// the grid asking for it could be left in the one that never got it.
	const doc = opts?.doc ?? activeDocument;

	// Already drawable in this document: nothing to do, whoever put it there.
	if (isFamilyLoaded(doc, family)) {
		return Promise.resolve<FontLoadResult>("ready");
	}

	const memo = memoFor(doc);
	const pending = memo.get(family);
	if (pending) return pending;

	const last = failedAt.get(family);
	if (!opts?.force && last !== undefined && Date.now() - last < FAILURE_COOLDOWN_MS) {
		return Promise.resolve<FontLoadResult>("failed");
	}

	const attempt = loadFamily(doc, family, scope).catch((): FontLoadResult => "failed");
	const load = Promise.race([attempt, scope.cancelled]).then((result) => {
		if (!scope.active) return "failed";
		if (result === "ready") {
			failedAt.delete(family);
		} else {
			// Drop the entry, not just the timestamp: keeping a resolved
			// "failed" promise memoized is exactly the bug this file exists to
			// prevent. The cooldown above is what stops the retry storm.
			failedAt.set(family, Date.now());
			memo.delete(family);
		}
		return result;
	});
	memo.set(family, load);
	return load;
}

async function loadFamily(doc: Document, family: string, scope: MaterialFontSession): Promise<FontLoadResult> {
	const store = materialFontStore();
	const cached = canUseStore(scope, store) ? await readCached(store, family, scope) : null;
	if (cached && (await addFace(doc, family, cached, scope))) return "ready";
	if (!scope.active) return "failed";

	const downloaded = await downloadMaterialFont(family, scope);
	if (!downloaded || !(await addFace(doc, family, downloaded, scope))) return "failed";
	// The grid is already painted; this only buys the next launch its offline
	// start, so it is deliberately not awaited.
	void saveToCache(family, downloaded, scope);
	return "ready";
}

/** The bytes saved by an earlier download. Zero network. */
async function readCached(store: FontStore, family: string, scope: MaterialFontSession): Promise<ArrayBuffer | null> {
	try {
		const bytes = await store.read(family);
		return bytes && canUseStore(scope, store) ? bytes : null;
	} catch {
		return null;
	}
}

/** Register a font file in one document, owned by this session. */
async function addFace(
	doc: Document,
	family: string,
	bytes: ArrayBuffer,
	scope: MaterialFontSession,
): Promise<boolean> {
	try {
		// The weight range spans the variable font's whole axis. Without it the
		// descriptor defaults to 400, and every other weight the toolbar offers
		// would be matched against a face that claims not to cover it.
		const face = new FontFace(family, bytes, {
			weight: "100 700",
			style: "normal",
		});
		await face.load();
		if (!scope.active) return false;
		(doc.fonts as FontFaceSet & SetlikeFontFaceSet).add(face);
		scope.own(() => (doc.fonts as FontFaceSet & SetlikeFontFaceSet).delete(face));
		return true;
	} catch (e) {
		if (scope.active) console.warn(`[CalloutStudio] "${family}" webfont unusable`, e);
		return false;
	}
}

/**
 * Keep the bytes just drawn with, so later launches skip the network.
 *
 * Entirely best-effort: every failure here is silent, because the grid the user
 * is looking at has already been painted. All this can cost is the next
 * launch's head start.
 */
async function saveToCache(family: string, bytes: ArrayBuffer, scope: MaterialFontSession): Promise<void> {
	const store = materialFontStore();
	if (!canUseStore(scope, store)) return;
	try {
		await store.write(family, bytes);
	} catch (e) {
		if (scope.active) console.warn(`[CalloutStudio] could not cache the "${family}" webfont`, e);
	}
}

/** fonts.check is true even for an absent family; inspect loaded faces instead. */
function isFamilyLoaded(doc: Document, family: string): boolean {
	let loaded = false;
	try {
		doc.fonts.forEach((face) => {
			if (face.family.replace(/^["']|["']$/g, "") === family && face.status === "loaded") loaded = true;
		});
	} catch {
		return false;
	}
	return loaded;
}

function memoFor(doc: Document): Map<string, Promise<FontLoadResult>> {
	const existing = loads.get(doc);
	if (existing) return existing;
	const created = new Map<string, Promise<FontLoadResult>>();
	loads.set(doc, created);
	return created;
}
