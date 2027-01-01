/**
 * tests/autoCompleteCursor.test.ts — the cursor after a suggestion, when the main window
 * draws nothing: it is minimised while the user writes in a window of their own, or Obsidian
 * is still starting. The frames a browser owes a window wait until it is seen again, and the
 * line under a new callout must not wait with them.
 *
 * Where the cursor lands, in all the cases, is in e2e/stories/autocomplete.e2e.ts.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
// Listed first: importing it installs the DOM globals.
import { installFakeDom } from "./support/fakeDom";
import { parkCursor, placeCursorAfterPick } from "../src/editor/autoCompleteCursor";
import { asEditor, editor } from "./support/fakeEditor";

const fakeDom = installFakeDom();

/** Every timer, and the ones they start. No frame comes. */
function onlyTimers(): void {
	while (fakeDom.window.pendingTimers() > 0) fakeDom.window.flushTimers();
}

describe("the cursor after a suggestion, in a window that draws no frame", () => {
	beforeEach(() => {
		fakeDom.window.clearTimers();
		fakeDom.window.flushFrames();
		fakeDom.window.clearTimers();
	});

	it("still opens the line under a new callout, and only once", () => {
		const note = editor("> [!warning] Warning");
		placeCursorAfterPick(asEditor(note), 0, "regular", true);
		onlyTimers();
		assert.equal(note.getValue(), "> [!warning] Warning\n> ");
		assert.deepEqual(note.getCursor(), { line: 1, ch: 2 });
		// The window is seen again: the late frame has nothing left to do.
		fakeDom.window.flushFrames();
		onlyTimers();
		assert.equal(note.getValue(), "> [!warning] Warning\n> ");
	});

	it("still puts the cursor back in the brackets, and goes on", () => {
		const note = editor("> [!warning]");
		let wentOn = 0;
		parkCursor(asEditor(note), { line: 0, ch: 11 }, () => wentOn++);
		note.setCursor({ line: 0, ch: 0 });
		onlyTimers();
		assert.deepEqual(note.getCursor(), { line: 0, ch: 11 });
		assert.equal(wentOn, 1);
	});
});
