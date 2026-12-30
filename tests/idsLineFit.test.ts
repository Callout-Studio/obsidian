/**
 * tests/idsLineFit.test.ts — how many of a callout's IDs its row shows
 * (settings/sections/idsLineFit.ts, `countShownIds`): all of them when they fit with no
 * `+N`; otherwise the most that fit with it after them, which can be none. An ID is never
 * cut in half. A single one is always shown, because it has no count to go into.
 *
 * That the line follows its row and its window is in e2e/stories/calloutRows.e2e.ts.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { countShownIds } from "../src/settings/sections/idsLineFit";

/** Four 36px ids side by side with 4px between them: 156px in all. */
const WIDTHS = [36, 36, 36, 36];
const GAP = 4;
/** A `+N` that is 20px wide, whatever N is. */
const CHIP = 20;

describe("how many ids the line shows", () => {
	/** How many of the four ids show in `room` px. */
	const shownIn = (room: number, chip = CHIP, widths: readonly number[] = WIDTHS): number =>
		countShownIds(widths, GAP, room, chip);

	it("shows every id when they all fit, with no room kept for a chip", () => {
		assert.strictEqual(shownIn(200), 4);
		assert.strictEqual(shownIn(156), 4, "snug is still inside");
	});

	it("keeps the most whole ids that fit with the chip after them", () => {
		// Two ids end at 76, a 4px gap and the 20px chip make 100.
		assert.strictEqual(shownIn(100), 2);
		assert.strictEqual(shownIn(99), 1, "a pixel short of the chip");
		assert.strictEqual(shownIn(140), 3);
	});

	it("counts an id that fits alone but leaves no room for the chip", () => {
		// The third id ends at 116: it fits a 120px line, but it and a chip (140) do not.
		assert.strictEqual(shownIn(120), 2);
		assert.strictEqual(shownIn(150), 3);
	});

	it("gives up an id for a wider chip", () => {
		assert.strictEqual(shownIn(100), 2);
		assert.strictEqual(shownIn(100, 60), 1);
	});

	it("counts ids of different widths by where each one ends", () => {
		// 10 + 4 + 50 = 64, + 4 + 10 = 78, and the chip needs 24 more: 102.
		assert.strictEqual(shownIn(102, CHIP, [10, 50, 10, 60]), 3);
		assert.strictEqual(shownIn(101, CHIP, [10, 50, 10, 60]), 2);
	});

	it("never cuts an id: when the first does not fit beside the chip, the chip is the whole line", () => {
		// 36px of id and 24px of gap and chip: 60.
		assert.strictEqual(shownIn(60), 1);
		assert.strictEqual(shownIn(59), 0, "the first id goes into the count too");
		assert.strictEqual(shownIn(40), 0);
		assert.strictEqual(shownIn(0), 0);
	});

	it("always shows a single id, which has no count to go into", () => {
		assert.strictEqual(countShownIds([140], GAP, 100, CHIP), 1, "too long: the style sheet shortens it");
		assert.strictEqual(countShownIds([80], GAP, 100, CHIP), 1);
		assert.strictEqual(countShownIds([], GAP, 100, CHIP), 0);
	});
});
