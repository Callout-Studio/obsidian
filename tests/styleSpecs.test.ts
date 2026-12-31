/**
 * tests/styleSpecs.test.ts — the style pages' slider definitions
 * (settings/styleSpecs.ts), which give each slider its range and its place in
 * the settings.
 *
 * What is checked: an inline callout's corner rounding goes to 25px, which a
 * pill at its largest text scale (1.5×) needs to round its ends fully, while
 * the other roles stop at 24px; the slider reads and writes the inline
 * frame only; and a block callout's, which Obsidian and the theme round by
 * themselves, shows what they draw until a number is chosen.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_SETTINGS } from "../src/constants";
import { blockRoundingSlider, cornerRoundingSlider, isSliderChanged, resetSlider } from "../src/settings/styleSpecs";

describe("corner rounding", () => {
	it("goes to 25px for an inline callout and 24px for the other roles", () => {
		assert.equal(cornerRoundingSlider("inline").min, 0);
		assert.equal(cornerRoundingSlider("inline").max, 25);
		assert.equal(cornerRoundingSlider("heading").max, 24);
		assert.equal(cornerRoundingSlider("regular").max, 24);
	});

	it("reads and writes the inline frame, and leaves the block frame alone", () => {
		const settings = structuredClone(DEFAULT_SETTINGS);
		const radius = cornerRoundingSlider("inline");
		assert.equal(radius.get(settings), DEFAULT_SETTINGS.globalStyle.inline.borderRadius);
		radius.set(settings, 25);
		assert.equal(settings.globalStyle.inline.borderRadius, 25);
		assert.equal(settings.globalStyle.borderRadius, DEFAULT_SETTINGS.globalStyle.borderRadius);
		assert.equal(isSliderChanged(radius, settings), true);
		resetSlider(radius, settings);
		assert.deepEqual(settings, DEFAULT_SETTINGS);
	});

	it("shows what a block callout is drawn with until a number is chosen, that one too", () => {
		const settings = structuredClone(DEFAULT_SETTINGS);
		let drawn = 8;
		const radius = blockRoundingSlider(() => drawn);
		assert.equal(radius.get(settings), 8);
		assert.equal(isSliderChanged(radius, settings), false);
		drawn = 12;
		assert.equal(radius.get(settings), 12, "another theme");

		for (const px of [4, 12]) {
			radius.set(settings, px);
			assert.equal(radius.get(settings), px);
			assert.equal(isSliderChanged(radius, settings), true, `${px}: ↺ has something to take back`);
			resetSlider(radius, settings);
			assert.deepEqual(settings, DEFAULT_SETTINGS);
		}
	});
});
