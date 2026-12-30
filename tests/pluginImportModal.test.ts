/**
 * tests/pluginImportModal.test.ts — the Admonition and Callout Manager import
 * window, which both importers share.
 *
 * It used to show two Import buttons at once — one inside the "This vault" row,
 * one in the footer that only read the paste box — and Admonition's "Choose
 * file…" imported the moment a file was picked. Later it split into views
 * behind a Back arrow, became boxes that were their own buttons (one of which
 * read the clipboard the moment it was clicked), and then one view at a time
 * behind a small link. What this file pins on the real window is what it is
 * now:
 *
 * - **One screen.** "This vault" and the source's one fallback — a file card
 *   for Admonition, a paste card for Callout Manager — are both there whenever
 *   the other plugin's data is found. When it is not, the vault card is simply
 *   gone: no greyed-out card, and no line saying the plugin isn't installed.
 * - **Exactly one Import**, in the footer, acting on the active option — the
 *   one wearing the ring. The rule itself, as pure state, is
 *   tests/pluginImportFlow.test.ts.
 * - **Every action has a button that says what it does.** A file is uploaded
 *   with Upload, which is the same button that then reads Replace, and a
 *   notice — not a green icon — says which happened. The text box is filled by
 *   the user, or by the Paste button: the only thing that reads the clipboard.
 *
 * `harness()` is Admonition's window (a file); `pasteHarness()` is Callout
 * Manager's (pasted text).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Modal } from "obsidian";
import { t } from "../src/i18n";
import {
	harness,
	importButton,
	ready,
	recordingPlan,
	recordingSource,
	settle,
	stage,
	stubReport,
} from "./support/pluginImportHarness";

const FOUND = { dataJson: "[1, 2, 3]" };

/** A `text()` that resolves only when the suite says so. */
function deferredText(): { text: () => Promise<string>; resolve: (value: string) => void } {
	let resolve: (value: string) => void = () => {};
	const promise = new Promise<string>((r) => {
		resolve = r;
	});
	return { text: () => promise, resolve: (value) => resolve(value) };
}

describe("the plugin import window: one Import", () => {
	it("starts one import however often Import is pressed", async () => {
		const h = harness(FOUND);
		try {
			h.modal.onOpen();
			await settle();
			const btn = importButton(h);
			btn.fire("click");
			btn.fire("click");
			btn.fire("click");
			await settle();
			assert.deepEqual(h.rec.planned, ["vault"]);
		} finally {
			h.destroy();
		}
	});
});

describe("the plugin import window: work that outlives it", () => {
	it("draws nothing when the probe settles after the window closed", async () => {
		const h = harness(FOUND);
		try {
			h.modal.onOpen();
			h.modal.close();
			await settle();
			assert.equal(h.contentEl.children.length, 0);
		} finally {
			h.destroy();
		}
	});

	it("reports nothing when a file is read after the window closed", async () => {
		const report = stubReport();
		const h = harness();
		try {
			h.modal.onOpen();
			await settle();
			const file = deferredText();
			stage(h, "slow.json", file.text);
			importButton(h).fire("click");
			h.modal.close();
			file.resolve("bad");
			await settle();
			assert.deepEqual(report.seen, []);
		} finally {
			report.restore();
			h.destroy();
		}
	});

	it("applies nothing when the window is closed while the import is planning", async () => {
		let release: () => void = () => {};
		const h = harness({
			...FOUND,
			source: (rec) => ({
				...recordingSource(rec),
				fromDataJson: () => ({
					size: 1,
					plan: () =>
						new Promise((resolve) => {
							release = () => resolve(recordingPlan("late", 1, rec));
						}),
				}),
			}),
		});
		try {
			h.modal.onOpen();
			await settle();
			importButton(h).fire("click");
			await settle();
			h.modal.close();
			release();
			await settle();
			assert.deepEqual(h.rec.applied, []);
		} finally {
			h.destroy();
		}
	});
});

/**
 * On a phone Obsidian's `Modal.close()` slides the window out and calls
 * `onClose` only afterwards, so the window has to count as closed from
 * `close()` itself. The stub's `Modal` has no `close`; these give it one that,
 * like the phone, does not call `onClose` yet.
 */
describe("the plugin import window: closing on a phone", () => {
	function slideOutClose(): { calls: () => number; restore: () => void } {
		const saved = Object.getOwnPropertyDescriptor(Modal.prototype, "close");
		let calls = 0;
		Object.defineProperty(Modal.prototype, "close", {
			configurable: true,
			writable: true,
			value() {
				calls++;
			},
		});
		return {
			calls: () => calls,
			restore: () => {
				if (saved) Object.defineProperty(Modal.prototype, "close", saved);
				else Reflect.deleteProperty(Modal.prototype, "close");
			},
		};
	}

	it("applies nothing that finishes planning while the window slides out", async () => {
		const phone = slideOutClose();
		let release: () => void = () => {};
		const h = harness({
			...FOUND,
			nativeClose: true,
			source: (rec) => ({
				...recordingSource(rec),
				fromDataJson: () => ({
					size: 1,
					plan: () =>
						new Promise((resolve) => {
							release = () => resolve(recordingPlan("late", 1, rec));
						}),
				}),
			}),
		});
		try {
			h.modal.onOpen();
			await settle();
			importButton(h).fire("click");
			await settle();
			h.modal.close();
			release();
			await settle();
			assert.deepEqual(h.rec.applied, []);
		} finally {
			phone.restore();
			h.destroy();
		}
	});

	it("does not re-arm Import while the window slides out after a successful import", async () => {
		const phone = slideOutClose();
		const h = harness({ ...FOUND, nativeClose: true });
		try {
			h.modal.onOpen();
			await settle();
			importButton(h).fire("click");
			await settle();
			assert.deepEqual(h.rec.applied, ["vault"]);
			assert.equal(phone.calls(), 1);
			assert.equal(importButton(h).textContent, t("import.importing"));
			assert.equal(ready(importButton(h)), false);
			importButton(h).fire("click");
			await settle();
			assert.deepEqual(h.rec.applied, ["vault"], "a second tap imports nothing");
		} finally {
			phone.restore();
			h.destroy();
		}
	});
});
