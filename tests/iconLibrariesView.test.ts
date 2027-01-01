/**
 * tests/iconLibrariesView.test.ts — the list of icon libraries on a slow disk.
 *
 * What a person sees and presses is in e2e/stories/iconLibraries.e2e.ts. A story cannot
 * hold the disk: Obsidian does one file operation after another, so looking for a file can
 * wait behind everything that is being saved.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../src/constants";
import { PACK_MANIFEST } from "../src/icons/data/packManifest";
import type { PackDataStore, PackLoadState } from "../src/icons/PackDataStore";
import { IconLibrariesView } from "../src/settings/iconpicker/IconLibrariesView";
import type { IconPackId } from "../src/types";
import { asEl, el, FakeElement, installFakeDom } from "./support/fakeDom";

installFakeDom();
// Reduced motion: the rows change at once instead of sliding.
Object.assign(window, { matchMedia: () => ({ matches: true }) });

/** The list, open, with pack files whose state the test sets, and a disk that answers when it says so. */
function open() {
	const states = new Map<IconPackId, PackLoadState>();
	const listeners = new Set<() => void>();
	let answer = (): void => {};
	const disk = new Promise<void>((resolve) => (answer = resolve));
	const packs = {
		state: (id: IconPackId) => states.get(id) ?? "unavailable",
		info: (id: IconPackId) => PACK_MANIFEST[id],
		loadAllFromDisk: () => disk,
		onChange: (cb: () => void) => {
			listeners.add(cb);
			return () => listeners.delete(cb);
		},
	};
	const view = new IconLibrariesView({
		app: {} as App,
		settings: structuredClone(DEFAULT_SETTINGS),
		saveSettings: () => Promise.resolve(),
		settingsWriter: { isFrozen: false },
		registry: { getCommitted: () => [], getUserImages: () => [] },
		icons: { packs: packs as unknown as PackDataStore, deleteLibrary: () => Promise.resolve(true) },
		countFor: () => undefined,
	});
	const containerEl = el({ cls: "modal-content" });
	view.open({ containerEl: asEl(containerEl), descClass: "", scroller: () => null });
	return {
		view,
		listeners,
		setState(id: IconPackId, state: PackLoadState): void {
			states.set(id, state);
			for (const cb of [...listeners]) cb();
		},
		answer: async (): Promise<void> => {
			answer();
			await setImmediate();
		},
		row: (id: string): FakeElement =>
			containerEl.querySelectorAll(".cs-icon-library-row").find((row) => row.dataset.csItemId === id)!,
	};
}

describe("the list of icon libraries while the disk is slow", () => {
	it("shows a download from the moment the list is open", () => {
		const list = open();
		list.setState("octicons", "loading");
		assert.ok(list.row("octicons").querySelector(".callout-studio-spinner"));
		list.setState("octicons", "ready");
		assert.ok(list.row("octicons").querySelector(".cs-icon-library-delete"));
	});

	it("leaves the rows alone when nothing changed, so a press or the keyboard's focus is not lost", async () => {
		const list = open();
		const row = list.row("lucide");
		await list.answer();
		assert.ok(list.row("lucide") === row);
	});

	it("stops following the files once it is closed", async () => {
		const list = open();
		void list.view.close();
		await list.answer();
		assert.equal(list.listeners.size, 0);
	});
});
