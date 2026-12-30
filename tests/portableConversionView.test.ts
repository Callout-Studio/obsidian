import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Plugin, type WorkspaceLeaf } from "obsidian";
import { getLocale, setLocale, registerLocale, t } from "../src/i18n";
import { he } from "../src/i18n/he";
import { PORTABLE_CONVERSION_VIEW } from "../src/portable/PortableConversionView";
import {
	registerPortableConversionView,
	refreshPortableConversionViewLocale,
} from "../src/portable/registerPortableConversionView";
import { portableConversionViewHarness as harness } from "./support/portableConversionViewHarness";

describe("portable conversion sidebar", () => {
	it("makes every source line accessible and preserves scroll and checkbox focus", async () => {
		const h = harness({ "a.md": Array.from({ length: 125 }, (_, i) => `Line ${i} [!note]`).join("\n") });
		try {
			await h.view.onOpen();
			assert.equal(h.inputs().length, 100);
			h.click("more");
			assert.equal(h.inputs().length, 125);
			const scroll = h.root.querySelector(".cs-portable-results-scroll")!;
			scroll.scrollTop = 250;
			h.inputs()[124]!.focus();
			h.choose(124, false);
			assert.equal(scroll.scrollTop, 250);
			assert.equal(h.root.ownerDocument.activeElement, h.inputs()[124]);
			assert.deepEqual(h.inputs()[124]!.lastFocusOptions, { preventScroll: true });
			const all = h.root.querySelector('input[data-action="toggle-all"]')! as unknown as HTMLInputElement;
			assert.equal(all.checked, false, "native checkbox activation will select all from a partial selection");
			assert.equal(all.indeterminate, true);
			assert.equal(all.getAttribute("aria-label"), t("portable.selectAll"));
			all.checked = true;
			all.indeterminate = false;
			h.root.fire("change", { target: all });
			assert.ok(h.inputs().every((input) => input.checked));
			assert.equal(all.indeterminate, false);
			assert.equal(all.getAttribute("aria-label"), t("portable.selectNone"));
			all.checked = false;
			h.root.fire("change", { target: all });
			assert.ok(h.inputs().every((input) => !input.checked));
			assert.equal(all.indeterminate, false);
			assert.equal(all.getAttribute("aria-label"), t("portable.selectAll"));
			all.checked = true;
			h.root.fire("change", { target: all });
			assert.ok(h.inputs().every((input) => input.checked));
			assert.equal(all.getAttribute("aria-label"), t("portable.selectNone"));
		} finally {
			await h.destroy();
		}
	});
	it("renders source and replacement text literally without truncating long or HTML-looking lines", async () => {
		const source = `[!note]{Text <img src="x" onerror="alert(1)"> ${"x".repeat(500)}}`;
		const h = harness({ "a.md": source });
		try {
			await h.view.onOpen();
			assert.equal(h.root.querySelector("img"), null);
			const codes = h.root.querySelectorAll("code");
			assert.equal(codes.length, 2);
			assert.equal(codes[0]!.textContent, source);
			assert.equal(codes[1]!.textContent, source.slice("[!note]{".length, -1));
			assert.ok(codes.every((code) => code.getAttribute("dir") === "ltr"));
		} finally {
			await h.destroy();
		}
	});
	it("allows a safe subset of conflicting headings without dropping an existing valid choice", async () => {
		const h = harness({ "a.md": "# Same [!a]\n# Same [!b]\n[[#Same a]]\n[[#Same b]]" });
		try {
			await h.view.onOpen();
			assert.deepEqual(
				h.inputs().map((input) => input.checked),
				[false, false],
			);
			assert.ok(h.inputs().every((input) => !input.disabled));
			h.choose(0, true);
			assert.deepEqual(
				h.inputs().map((input) => input.checked),
				[true, false],
			);
			h.choose(1, true);
			assert.deepEqual(
				h.inputs().map((input) => input.checked),
				[true, false],
			);
			assert.equal(h.status(), t("portable.selectionConflict"));
			h.choose(0, false);
			h.choose(1, true);
			assert.deepEqual(
				h.inputs().map((input) => input.checked),
				[false, true],
			);
			assert.equal(h.status(), "");
		} finally {
			await h.destroy();
		}
	});
	it("localizes the sidebar after registration without rescanning or resetting exclusions", async () => {
		const h = harness(),
			previous = getLocale();
		const plugin = { app: h.app, registerView: () => {} } as unknown as Plugin;
		try {
			refreshPortableConversionViewLocale(
				new Proxy(
					{},
					{
						get: () => {
							throw new Error("No host access");
						},
					},
				) as Plugin,
			);
			registerPortableConversionView(plugin);
			await h.view.onOpen();
			h.choose(1, false);
			const reads = h.reads.length;
			const beforeGetLeaves = h.app.workspace.getLeavesOfType.bind(h.app.workspace);
			h.app.workspace.getLeavesOfType = (type) =>
				type === PORTABLE_CONVERSION_VIEW
					? [{ view: h.view } as unknown as WorkspaceLeaf]
					: beforeGetLeaves(type);
			registerLocale("he", he);
			setLocale("he");
			refreshPortableConversionViewLocale(plugin);
			assert.equal(h.button("convert").textContent, t("portable.convertSelected"));
			assert.equal(h.inputs()[1]!.checked, false);
			assert.equal(h.reads.length, reads);
		} finally {
			setLocale(previous);
			await h.destroy();
		}
	});
});
