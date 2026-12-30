/**
 * tests/modalAutofocus.test.ts — where the cursor lands when a window opens.
 *
 * - **A window that creates or searches takes the cursor on a computer**, so the first
 *   key goes into its name or search field.
 * - **No window does on a phone or tablet**, where the keyboard would come up over it.
 * - **A window that edits does not anywhere**: it is already filled in.
 *
 * Checked as rules about the source, so that they hold for the next window too. That the
 * cursor is really there is in e2e/stories/calloutEditor.e2e.ts and quickInsert.e2e.ts.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { blankLiterals, readRepoFile, report } from "./support/sourceScan";

/* -------------------------------------------------------------------------- */
/* 110 — which window calls the helper, as a source rule                        */
/* -------------------------------------------------------------------------- */

/**
 * Each window that can both create and edit, with the expression that decides
 * which it is doing. The expression is quoted from the window's own `setTitle`
 * call, which is the point: the field is focused on exactly the windows that
 * call themselves "New …", and a future change that splits the two apart has to
 * do it here as well.
 */
const CREATE_ONLY: Array<{
	file: string;
	guard: string;
	newTitleKey: string;
}> = [
	{
		file: "src/settings/CalloutEditor.ts",
		guard: "if (!this.existingId) {",
		newTitleKey: "editor.newCallout",
	},
	{
		file: "src/settings/PaletteEditorModal.ts",
		guard: "if (!this.existing) {",
		newTitleKey: "palette.newTitle",
	},
];

/**
 * Search surfaces with no create/edit gate. The icon picker has separate
 * panels for bundled packs and user images.
 */
const SEARCH_SURFACES: string[] = [
	"src/settings/QuickInsertModal.ts",
	"src/settings/ReplaceCalloutModal.ts",
	"src/settings/iconpicker/PackPanel.ts",
	"src/settings/iconpicker/ImagePanel.ts",
];

/** Every plugin window that places the cursor in a text field on open. */
const AUTOFOCUSED: string[] = [...CREATE_ONLY.map((w) => w.file), ...SEARCH_SURFACES];

/** How many times `code` calls `name(`, ignoring the import that names it. */
function callCount(code: string, name: string): number {
	return [...code.matchAll(new RegExp(`\\b${name}\\s*\\(`, "g"))].length;
}

describe("plugin windows only autofocus text on desktop", () => {
	for (const { file, guard, newTitleKey } of CREATE_ONLY) {
		it(`${file} focuses its name field only behind \`${guard}\``, () => {
			const text = readRepoFile(file);
			const code = blankLiterals(text);
			const calls = [...code.matchAll(/\bautofocusOnDesktop\s*\(/g)];
			assert.strictEqual(calls.length, 1, `expected exactly one autofocusOnDesktop call in ${file}`);
			const before = code.slice(0, calls[0]?.index ?? 0);
			assert.ok(
				before.includes(guard),
				`${file} calls autofocusOnDesktop outside \`${guard}\` — an edit ` + `window would take the cursor too`,
			);
			// …and the call is still INSIDE that block. Any `}` in between would
			// have closed it (a nested block would have to close too), which is
			// how a guard silently stops covering the line it was written for.
			const after = before.slice(before.lastIndexOf(guard) + guard.length);
			assert.ok(
				!after.includes("}"),
				`${file} closes the \`${guard}\` block before it reaches ` +
					`autofocusOnDesktop, so the guard no longer covers it`,
			);
			// And the same expression still names the window.
			assert.ok(
				text.includes(newTitleKey),
				`${file} no longer uses ${newTitleKey}; re-check that the guard ` +
					`above still means "this window is creating something"`,
			);
		});
	}

	it("no window calls the removed unconditional helper", () => {
		const bad = AUTOFOCUSED.filter((file) => callCount(blankLiterals(readRepoFile(file)), "autofocusOnOpen") > 0);
		assert.deepStrictEqual(
			bad,
			[],
			report(
				"These windows call autofocusOnOpen, which would raise the " +
					"phone keyboard. Use autofocusOnDesktop:",
				bad,
			),
		);
	});

	for (const file of SEARCH_SURFACES) {
		it(`${file} focuses its search field on desktop only`, () => {
			const code = blankLiterals(readRepoFile(file));
			assert.strictEqual(
				callCount(code, "autofocusOnDesktop"),
				1,
				`expected exactly one autofocusOnDesktop call in ${file}`,
			);
		});
	}

	it("no window focuses a text field directly", () => {
		// The regression this replaces was a bare `text.inputEl.focus()` in the
		// callout editor. Any new one reintroduces every part of the rule at
		// once: no create/edit gate, no platform gate, and no `preventScroll`.
		//
		// The receivers are DERIVED, not guessed: every field each window
		// declares as an `HTMLInputElement`, plus `.inputEl` for the windows
		// that reach through a `TextComponent`. Naming them by hand is what let
		// the first draft of this rule miss `searchEl.focus()` — a field whose
		// name says nothing about being an input.
		//
		// It stays deliberately blind to `focus()` on anything else: some
		// windows legitimately focus a popup menu or the note's own editor,
		// none of which is a text field or raises a keyboard.
		const bad: string[] = [];
		for (const file of AUTOFOCUSED) {
			const code = blankLiterals(readRepoFile(file));
			const fields = [...code.matchAll(/\b(\w+)\s*:\s*HTMLInputElement\b/g)].map((m) => m[1] ?? "");
			const receivers = [...new Set([...fields, "inputEl"])];
			for (const name of receivers) {
				const direct = new RegExp(`\\.?\\b${name}\\s*\\??\\.focus\\s*\\(`, "g");
				for (const m of code.matchAll(direct)) {
					bad.push(`${file}: ${(m[0] ?? "").trim()}`);
				}
			}
		}
		assert.deepStrictEqual(
			bad,
			[],
			report(
				"These focus a text field directly. Route modal-open focus " +
					"through autofocusOnDesktop so mobile keeps its keyboard closed:",
				bad,
			),
		);
	});

	it("the removed keyboard-settle hack has not crept back", () => {
		// The workaround this replaces held the scroller's scrollTop for ~400ms
		// after focusing, so the soft keyboard could not drag the window. It was
		// removed because it read as a delayed lurch rather than as no jump at
		// all. Anything timer-shaped here is that idea coming back.
		const code = blankLiterals(readRepoFile("src/settings/modalAutofocus.ts"));
		const relapses = ["setTimeout", "addEventListener", "scrollTop"].filter((token) => code.includes(token));
		assert.deepStrictEqual(
			relapses,
			[],
			report(
				"modalAutofocus is meant to be a focus call and a platform gate. " +
					"These are the removed scroll-hold workaround returning:",
				relapses,
			),
		);
	});
});
