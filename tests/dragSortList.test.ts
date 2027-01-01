/**
 * tests/dragSortList.test.ts — what can cut a drag short, or go on after it
 * (ui/DragSortList.ts): another pointer, a pointer that is lost or cancelled, a second
 * drag before the first has settled, a page that goes away in the middle, and the list
 * that scrolls while a row is held at its edge.
 *
 * Dragging itself, with the mouse and with a finger, is in
 * e2e/stories/iconLibraries.e2e.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { el, installFakeDom } from "./support/fakeDom";
import { dragSortHarness } from "./support/dragSortHarness";

installFakeDom();

describe("drag reorder gesture lifetime", () => {
	it("persists the drop before its settling animation finishes", () => {
		const h = dragSortHarness();
		try {
			h.down(h.rows[0]!);
			h.move(110);
			h.up();
			assert.deepEqual(h.order(), ["b", "c", "a", "d"]);
			assert.deepEqual(h.model, h.order());
			assert.deepEqual(h.moves, [[0, 2]]);
			assert.ok(h.animations.some((animation) => animation.running));
			h.finishAnimations();
			assert.equal(h.moves.length, 1, "settling is cosmetic, with no later save");
		} finally {
			h.cleanup();
		}
	});

	for (const next of ["same", "different"] as const) {
		it(`can grab the ${next} row again before the previous drop settles`, () => {
			const h = dragSortHarness();
			try {
				h.down(h.rows[0]!);
				h.move(110);
				h.up();
				const previous = [...h.animations];
				const picked = h.rows[next === "same" ? 0 : 1]!;
				h.down(picked);
				h.move(next === "same" ? 8 : 150);
				const transform = picked.style.transform;
				for (const animation of previous) animation.finish();
				assert.equal(picked.parentElement, h.list);
				assert.ok(picked.hasClass("is-dragging"));
				assert.equal(picked.style.transform, transform);
				h.up();
				assert.equal(h.moves.length, 2);
				assert.deepEqual(h.model, h.order());
				h.finishAnimations();
				assert.equal(h.moves.length, 2);
			} finally {
				h.cleanup();
			}
		});
	}

	it("holds Obsidian's body.is-grabbing for the gesture, and clears it on every way out", () => {
		const h = dragSortHarness();
		const body = h.list.ownerDocument.body;
		try {
			h.down(h.rows[0]!);
			assert.ok(body.hasClass("is-grabbing"), "a grab sets it");
			h.up();
			assert.ok(!body.hasClass("is-grabbing"), "a drop clears it");

			h.down(h.rows[0]!, 7);
			h.loseCapture(7);
			assert.ok(!body.hasClass("is-grabbing"), "a lost capture clears it");

			h.down(h.rows[0]!);
			h.cleanup();
			assert.ok(!body.hasClass("is-grabbing"), "closing the window mid-drag clears it");
		} finally {
			h.cleanup();
		}
	});

	it("keeps Obsidian from taking the drag for a swipe of the window the list is in", () => {
		const h = dragSortHarness();
		try {
			h.down(h.rows[0]!);
			assert.equal(h.rows[0]!.children[0]!.dataset.ignoreSwipe, "true");
			h.up();
		} finally {
			h.cleanup();
		}
	});

	it("cancels a neighbour's slide when its handle is grabbed", () => {
		const h = dragSortHarness();
		try {
			h.down(h.rows[0]!);
			h.move(110);
			h.up();
			const neighbour = h.rows[1]!;
			const slide = h.animations.find((animation) => animation.row === neighbour)!;
			assert.ok(slide.running);
			h.down(neighbour);
			assert.ok(slide.cancelled, "a slide must not override the pointer transform");
			h.move(150);
			h.up();
			assert.deepEqual(h.model, h.order());
		} finally {
			h.cleanup();
		}
	});

	it("ignores another pointer and recovers after capture is lost", () => {
		const h = dragSortHarness();
		try {
			h.down(h.rows[0]!, 7);
			h.move(150, 8);
			h.up(8);
			assert.deepEqual(h.order(), ["a", "b", "c", "d"]);
			assert.equal(h.captured(), 7);
			h.move(110, 7);
			h.loseCapture(7);
			assert.ok(!h.list.hasClass("cs-dragging"));
			assert.deepEqual(h.model, h.order());
			h.down(h.rows[0]!, 9);
			h.move(8, 9);
			h.up(9);
			assert.equal(h.moves.length, 2);
			assert.deepEqual(h.model, ["a", "b", "c", "d"]);
		} finally {
			h.cleanup();
		}
	});

	it("can start a fresh gesture after pointer cancellation", () => {
		const h = dragSortHarness();
		try {
			h.down(h.rows[0]!);
			h.move(110);
			h.cancel();
			h.down(h.rows[0]!);
			h.move(8);
			h.up();
			assert.equal(h.moves.length, 2);
			assert.deepEqual(h.model, h.order());
		} finally {
			h.cleanup();
		}
	});

	it("cleanup removes drag state and pending settling cannot save again", () => {
		const h = dragSortHarness();
		h.down(h.rows[0]!);
		h.move(110);
		h.up();
		assert.equal(h.moves.length, 1);
		h.cleanup();
		assert.ok(h.animations.every((animation) => !animation.running));
		h.finishAnimations();
		assert.equal(h.moves.length, 1);
		assert.ok(!h.list.hasClass("cs-dragging"));
		assert.ok(h.rows.every((row) => !row.hasClass("is-dragging")));
		h.down(h.rows[0]!);
		h.move(8);
		h.up();
		assert.equal(h.moves.length, 1, "listeners are detached");
	});

	it("cleanup during a drag releases capture and removes the floating row style", () => {
		const h = dragSortHarness();
		h.down(h.rows[0]!);
		h.move(110);
		h.cleanup();
		assert.equal(h.captured(), undefined);
		assert.ok(!h.list.hasClass("cs-dragging"));
		assert.ok(h.rows.every((row) => !row.hasClass("is-dragging")));
		assert.equal(h.rows[0]!.style.transform, undefined);
		h.up();
		h.finishAnimations();
		assert.equal(h.moves.length, 0, "closing discards the unfinished gesture");
	});

	for (const reducedMotion of [false, true]) {
		it(`reorders repeatedly, end to end, with reduced motion ${reducedMotion}`, () => {
			const h = dragSortHarness({ reducedMotion });
			try {
				for (let i = 0; i < 4; i++) {
					h.down(h.rows[0]!);
					h.move(i % 2 === 0 ? 500 : -100);
					h.up();
					assert.deepEqual(h.model, h.order());
					h.finishAnimations();
				}
				assert.equal(h.moves.length, 4);
				if (reducedMotion) assert.equal(h.animations.length, 0);
			} finally {
				h.cleanup();
			}
		});
	}
});

/**
 * The edge auto-scroll (finding S4-12): a row held near the scroller's top or
 * bottom edge scrolls it, as Obsidian's own lists do, a step every frame, and
 * stops the moment the drag ends.
 */
describe("drag reorder edge auto-scroll", () => {
	/** A scroller 150px tall at the top of the window: its edge zones are 50px. */
	function scroller() {
		const box = el();
		Object.assign(box, { scrollTop: 0 });
		box.getBoundingClientRect = () => ({
			x: 0,
			y: 0,
			top: 0,
			bottom: 150,
			left: 0,
			right: 240,
			width: 240,
			height: 150,
			toJSON: () => ({}),
		});
		return box;
	}

	it("scrolls down while the row is held near the bottom edge, and stops on the drop", () => {
		const box = scroller();
		const h = dragSortHarness({ scroller: box });
		try {
			h.down(h.rows[0]!);
			h.move(145);
			h.view().flushFrames();
			h.view().flushFrames();
			const scrolled = box.scrollTop;
			assert.ok(scrolled > 0, "it scrolled");
			assert.ok(scrolled <= 30, "no more than 15px a frame");
			h.up();
			h.view().flushFrames();
			assert.equal(box.scrollTop, scrolled, "nothing scrolls once the row is dropped");
			assert.equal(h.view().pendingFrames(), 0, "and no frame is left waiting");
		} finally {
			h.cleanup();
		}
	});

	it("scrolls up near the top edge", () => {
		const box = scroller();
		Object.assign(box, { scrollTop: 100 });
		const h = dragSortHarness({ scroller: box });
		try {
			h.down(h.rows[1]!);
			h.move(5);
			h.view().flushFrames();
			assert.ok(box.scrollTop < 100);
		} finally {
			h.cleanup();
		}
	});

	it("leaves the scroller alone while the row is held away from its edges", () => {
		const box = scroller();
		const h = dragSortHarness({ scroller: box });
		try {
			h.down(h.rows[0]!);
			h.move(75);
			h.view().flushFrames();
			assert.equal(box.scrollTop, 0);
		} finally {
			h.cleanup();
		}
	});

	it("asks for no frame at all without a scroller", () => {
		const h = dragSortHarness();
		try {
			h.down(h.rows[0]!);
			assert.equal(h.view().pendingFrames(), 0);
		} finally {
			h.cleanup();
		}
	});
});
