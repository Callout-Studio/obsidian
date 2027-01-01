/**
 * tests/sidebarDrawer.test.ts — closing the sidebar that lies over the note
 * (`src/ui/sidebarDrawer.ts`): only on a phone or tablet, and only the one the
 * press came from.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { Platform } from "./support/obsidianStub";
import type { App, WorkspaceLeaf } from "obsidian";
import { closeSidebarDrawer } from "../src/ui/sidebarDrawer";

const drawer = (collapsed = false) => ({
	collapsed,
	collapse(): void {
		this.collapsed = true;
	},
});

function workspace(rightCollapsed = false) {
	const leftSplit = drawer();
	const rightSplit = drawer(rightCollapsed);
	const rootSplit = {};
	const leafIn = (root: object) => ({ getRoot: () => root }) as unknown as WorkspaceLeaf;
	return {
		app: { workspace: { leftSplit, rightSplit, rootSplit } } as unknown as App,
		leftSplit,
		rightSplit,
		inLeft: leafIn(leftSplit),
		inRight: leafIn(rightSplit),
		inMain: leafIn(rootSplit),
	};
}

describe("closing the sidebar over the note", () => {
	beforeEach(() => void (Platform.isMobile = true));
	afterEach(() => void (Platform.isMobile = false));

	it("closes the drawer the press came from, and not the other", () => {
		const right = workspace();
		assert.equal(closeSidebarDrawer(right.app, right.inRight), true);
		assert.deepEqual([right.leftSplit.collapsed, right.rightSplit.collapsed], [false, true]);

		const left = workspace();
		assert.equal(closeSidebarDrawer(left.app, left.inLeft), true);
		assert.deepEqual([left.leftSplit.collapsed, left.rightSplit.collapsed], [true, false]);
	});

	it("has nothing to close for a tab of the main area, or for no tab", () => {
		const w = workspace();
		assert.equal(closeSidebarDrawer(w.app, w.inMain), false);
		assert.equal(closeSidebarDrawer(w.app, undefined), false);
		assert.deepEqual([w.leftSplit.collapsed, w.rightSplit.collapsed], [false, false]);
	});

	it("says that nothing moves where the drawer is closed already", () => {
		const w = workspace(true);
		assert.equal(closeSidebarDrawer(w.app, w.inRight), false);
	});

	it("leaves a computer's sidebar open, because it stands beside the note", () => {
		Platform.isMobile = false;
		const w = workspace();
		assert.equal(closeSidebarDrawer(w.app, w.inRight), false);
		assert.equal(w.rightSplit.collapsed, false);
	});
});
