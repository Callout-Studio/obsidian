/**
 * tests/styleControls.test.ts — the live-update contract every style page's
 * slider follows (settings/styleControls.ts, `wireStyleSlider`).
 *
 * What a user sees of the sliders is in e2e/stories/globalStyle.e2e.ts. Two things are
 * left for here, because neither is a wrong picture:
 *
 * - **One inject per frame.** The reflow of each move is coalesced through
 *   `requestAnimationFrame`, so a fast drag repaints every frame instead of stalling
 *   behind a debounce until the thumb stops. A missing latch is only slow, and only on a
 *   fast drag.
 * - **One start and one end per drag.** Several events can each signal a start or an end
 *   (pointer and keyboard), and a caller that swaps in a preview of its own for the
 *   duration must see exactly one of each.
 */
import { asEl, fakeDom, FakeDocument, FakeWindow, type FakeElement } from "./support/fakeDom";
import assert from "node:assert";
import { describe, it } from "node:test";
import { createdSliders } from "./support/obsidianStub";
import type { SliderComponent } from "obsidian";
import { Setting } from "obsidian";
import { wireStyleSlider, type StyleSliderSpec } from "../src/settings/styleControls";
import type { SettingsTabPlugin } from "../src/settings/sections/types";

/* -------------------------------------------------------------------------- */
/* Harness                                                                    */
/* -------------------------------------------------------------------------- */

type Harness = {
	/**
	 * Cast once here rather than at each of the three dozen call sites below:
	 * `Setting` is typed against the real DOM, and nothing in this suite asks
	 * the parent for anything a real `HTMLElement` could not answer.
	 */
	parent: HTMLElement;
	plugin: SettingsTabPlugin;
	/** Every `cssInjector.inject(...)` argument, in order. */
	injects: Array<boolean | undefined>;
	saves: number;
	slider: () => SliderComponent;
	sliderEl: () => FakeElement;
	/** Move the thumb the way a pointer drag does. */
	drag: (value: number) => void;
};

/**
 * A parent element, a plugin, and a way to reach whatever slider gets built
 * into it. Clears the shared state first — the document, any frame the last
 * case left queued, and the stub's list of constructed sliders — so every test
 * starts from the same screen. Called first by every case here, which is what
 * lets the suite go without setup hooks like the rest of `tests/`.
 */
function harness(): Harness {
	createdSliders.length = 0;
	fakeDom.window.flushFrames();
	fakeDom.document.body.empty();

	const parent = asEl(fakeDom.document.body.createDiv({}));
	const injects: Array<boolean | undefined> = [];
	const state = { saves: 0 };

	const plugin = {
		cssInjector: {
			inject: (rerender?: boolean) => {
				injects.push(rerender);
			},
		},
		saveSettings: () => {
			state.saves++;
			return Promise.resolve();
		},
	} as unknown as SettingsTabPlugin;

	const slider = (): SliderComponent => {
		const built = createdSliders.at(-1);
		assert.ok(built, "no slider was built");
		return built as unknown as SliderComponent;
	};
	const sliderEl = (): FakeElement => (slider() as unknown as { sliderEl: FakeElement }).sliderEl;

	return {
		parent,
		plugin,
		injects,
		get saves() {
			return state.saves;
		},
		slider,
		sliderEl,
		drag: (value: number) => {
			const el = sliderEl();
			el.value = String(value);
			el.fire("input");
		},
	};
}

/** The spec a style page hands `wireStyleSlider`, over a mutable value. */
function spec(over: Partial<StyleSliderSpec> = {}): StyleSliderSpec & {
	written: number[];
} {
	const written: number[] = [];
	let value = 2;
	return {
		label: "Border width",
		min: 1,
		max: 4,
		step: 0.5,
		decimals: 1,
		suffix: "px",
		get: () => value,
		set: (v: number) => {
			value = v;
			written.push(v);
		},
		written,
		...over,
	};
}

/**
 * A slider wired the way a style page wires one: Obsidian's slider in a
 * `Setting` row, the row's window giving the frames. Returns what shows the
 * saved value again, as `wireStyleSlider` does.
 */
function addWiredSlider(plugin: SettingsTabPlugin, parentEl: HTMLElement, sliderSpec: StyleSliderSpec): () => void {
	const setting = new Setting(parentEl);
	let syncValue = (): void => {};
	setting.addSlider((slider) => {
		syncValue = wireStyleSlider(plugin, slider, setting.settingEl, sliderSpec);
	});
	return () => syncValue();
}

/* -------------------------------------------------------------------------- */
/* setSliderDisplay                                                           */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* wireStyleSlider — setup                                                    */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* wireStyleSlider — dragging                                                 */
/* -------------------------------------------------------------------------- */

describe("wireStyleSlider — one inject per frame", () => {
	it("does not repaint synchronously with the move", () => {
		const h = harness();
		addWiredSlider(h.plugin, h.parent, spec());
		h.drag(3);
		assert.deepStrictEqual(h.injects, []);
	});

	it("repaints once on the next frame", () => {
		const h = harness();
		addWiredSlider(h.plugin, h.parent, spec());
		h.drag(3);
		fakeDom.window.flushFrames();
		assert.deepStrictEqual(h.injects, [false]);
	});

	it("coalesces a burst of moves into that one repaint", () => {
		const h = harness();
		addWiredSlider(h.plugin, h.parent, spec());
		for (const v of [1.5, 2, 2.5, 3, 3.5]) h.drag(v);
		fakeDom.window.flushFrames();
		assert.deepStrictEqual(h.injects, [false]);
	});

	it("keeps the setting up to date on every one of them all the same", () => {
		// Coalescing the *paint* must not coalesce the value, or the callout
		// would settle on whichever move happened to win the frame.
		const h = harness();
		const s = spec();
		addWiredSlider(h.plugin, h.parent, s);
		for (const v of [1.5, 2, 2.5]) h.drag(v);
		assert.deepStrictEqual(s.written, [1.5, 2, 2.5]);
	});

	it("takes another frame for the next move", () => {
		const h = harness();
		addWiredSlider(h.plugin, h.parent, spec());
		h.drag(2);
		fakeDom.window.flushFrames();
		h.drag(3);
		fakeDom.window.flushFrames();
		assert.deepStrictEqual(h.injects, [false, false]);
	});

	it("asks the frame of the window the slider is in, not the main one", () => {
		// Obsidian 1.14 opens the settings as a window of their own. A frame
		// asked of the main window is held back while that window is hidden
		// behind them, so the drag would preview nothing until they closed.
		const h = harness();
		const settingsWindow = new FakeWindow();
		const parent = asEl(new FakeDocument(settingsWindow).body.createDiv({}));
		addWiredSlider(h.plugin, parent, spec());
		h.drag(3);
		fakeDom.window.flushFrames();
		assert.deepStrictEqual(h.injects, [], "the main window's frame ran the repaint");
		settingsWindow.flushFrames();
		assert.deepStrictEqual(h.injects, [false]);
	});

	it("skips the css-change re-render while dragging", () => {
		// `false` is the argument, and it is the reason a drag stays cheap:
		// geometry rides CSS variables and reflows when the stylesheet is
		// replaced, so forcing every open note to re-render would buy nothing.
		const h = harness();
		addWiredSlider(h.plugin, h.parent, spec());
		h.drag(3);
		fakeDom.window.flushFrames();
		assert.strictEqual(h.injects[0], false);
	});
});

/* -------------------------------------------------------------------------- */
/* wireStyleSlider — the drag lifecycle                                       */
/* -------------------------------------------------------------------------- */

describe("wireStyleSlider — start and end, exactly once each", () => {
	/** A spec that records the lifecycle callbacks in order. */
	function lifecycle(): { spec: StyleSliderSpec; log: string[] } {
		const log: string[] = [];
		return {
			spec: spec({
				onDragStart: () => log.push("start"),
				onDragEnd: () => log.push("end"),
			}),
			log,
		};
	}

	it("starts on pointer-down and ends on pointer-up", () => {
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.sliderEl().fire("pointerdown");
		h.sliderEl().fire("pointerup");
		assert.deepStrictEqual(log, ["start", "end"]);
	});

	it("ends on a cancelled pointer too", () => {
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.sliderEl().fire("pointerdown");
		h.sliderEl().fire("pointercancel");
		assert.deepStrictEqual(log, ["start", "end"]);
	});

	it("does not re-announce the start on every move", () => {
		// A pointer drag fires `input` continuously; a caller swapping in a
		// bespoke preview must not be told to swap it in again each time.
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.sliderEl().fire("pointerdown");
		for (const v of [2, 2.5, 3]) h.drag(v);
		assert.deepStrictEqual(log, ["start"]);
	});

	it("starts from a keyboard nudge, which fires no pointer event at all", () => {
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.drag(2.5);
		assert.deepStrictEqual(log, ["start"]);
	});

	it("treats the commit as the end of the drag", () => {
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.drag(2.5);
		void (h.slider() as unknown as { commit(v: number): unknown }).commit(2.5);
		assert.deepStrictEqual(log, ["start", "end"]);
	});

	it("does not announce an end that never began", () => {
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.sliderEl().fire("pointerup");
		void (h.slider() as unknown as { commit(v: number): unknown }).commit(2);
		assert.deepStrictEqual(log, []);
	});

	it("can be dragged again after it ended", () => {
		const h = harness();
		const { spec: s, log } = lifecycle();
		addWiredSlider(h.plugin, h.parent, s);
		h.sliderEl().fire("pointerdown");
		h.sliderEl().fire("pointerup");
		h.sliderEl().fire("pointerdown");
		h.sliderEl().fire("pointerup");
		assert.deepStrictEqual(log, ["start", "end", "start", "end"]);
	});

	it("gets by without either callback", () => {
		// Most sliders have no bespoke preview to swap in, and the pointer
		// listeners are only hung when one of the two is given.
		const h = harness();
		addWiredSlider(h.plugin, h.parent, spec());
		assert.doesNotThrow(() => {
			h.sliderEl().fire("pointerdown");
			h.sliderEl().fire("pointerup");
		});
	});
});

/* -------------------------------------------------------------------------- */
/* wireStyleSlider — showing a value again                                    */
/* -------------------------------------------------------------------------- */
