/**
 * tests/naturalBlockLook.test.ts — when the Block callout page measures how
 * Obsidian and the theme draw a callout (`src/settings/naturalBlockLook.ts`).
 *
 * That what it measures is what the notes show is in
 * e2e/stories/globalStyle.e2e.ts. Left for here is what no picture shows: a
 * visit that never opens the page measures nothing, and the page is drawn again
 * when the look changed and only then.
 */
import "./support/fakeDom";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NaturalBlockLook } from "../src/settings/naturalBlockLook";
import type { BlockLook } from "../src/utils/blockStyleChoice";

function play(drawn: BlockLook = { radius: 8, aligned: true }) {
	const world = { drawn, measured: 0 };
	const look = new NaturalBlockLook(() => {
		world.measured++;
		return { ...world.drawn };
	});
	return { world, look };
}

describe("the look a page shows", () => {
	it("is not measured until a page asks", () => {
		const { world, look } = play();
		look.revision();
		look.forget();
		look.revision();
		assert.equal(world.measured, 0);
	});

	it("is measured once however many rows read it", () => {
		const { world, look } = play();
		assert.deepEqual([look.read(), look.read()], [world.drawn, world.drawn]);
		assert.equal(world.measured, 1);
	});

	it("moves the revision when either part changed, and only then", () => {
		const { world, look } = play();
		look.read();
		const first = look.revision();
		assert.equal(look.revision(), first);

		world.drawn = { radius: 12, aligned: true };
		const second = look.revision();
		assert.notEqual(second, first);
		assert.equal(look.read().radius, 12, "the page drawn next shows the new one");
		assert.equal(look.revision(), second);

		world.drawn = { radius: 12, aligned: false };
		assert.notEqual(look.revision(), second);
	});

	it("is measured anew after the settings closed", () => {
		const { world, look } = play();
		look.read();
		look.forget();
		world.drawn = { radius: 0, aligned: false };
		assert.deepEqual(look.read(), world.drawn);
	});
});
