/**
 * tests/blockStyleChoice.test.ts — a block callout's corner rounding and the
 * place of its text are either the user's choice or Obsidian's and the theme's
 * (`src/utils/blockStyleChoice.ts`).
 *
 * What is at stake: up to 3.3.0 a saved rounding of 4 and an alignment that is
 * off were what a vault had without anyone touching them. If an update read
 * them as choices, every such vault would be held to the look Obsidian had
 * before 1.16. And once a 4 is chosen, it has to be drawn.
 *
 * - **An older file chooses nothing** with those two values, and keeps every other.
 * - **Whatever is chosen is drawn**, in the vault's stylesheet and in the exported
 *   snippet, the default-looking values too.
 * - **The Align content switch** shows what is drawn, and flipping it back is
 *   choosing nothing again.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_SETTINGS } from "../src/constants";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { buildSnippetCss } from "../src/manager/cssSnippetExport";
import { ownControls } from "../src/settings/declarative/stylePages";
import type { TreeContext } from "../src/settings/declarative/types";
import type { BlockLook } from "../src/settings/naturalBlockLook";
import type { PluginData } from "../src/types";
import {
	chooseBlockAlignment,
	chooseBlockRadius,
	chosenBlockAlignment,
	chosenBlockRadius,
	shownGlobalStyle,
} from "../src/utils/blockStyleChoice";
import { definition, harness, rulesMatching, valueOf } from "./support/cssInjectorHarness";

const fresh = () => structuredClone(DEFAULT_SETTINGS);

/** The registry after loading what 3.3.0 saved with this block style. */
function savedBefore(borderRadius: number, alignContentWithTitle: boolean): CalloutRegistry {
	const old = new CalloutRegistry();
	old.load(null);
	const data = old.toSaveData();
	Object.assign(data.settings.globalStyle, { borderRadius, alignContentWithTitle });
	const { blockStyleChosen, ...settings } = data.settings;
	assert.ok(blockStyleChosen, "this version saves the choices");
	const registry = new CalloutRegistry();
	registry.load({ ...data, settings } as PluginData);
	return registry;
}

describe("a file from before the choices were saved", () => {
	it("chose neither with the values every vault had", () => {
		const { settings } = savedBefore(4, false);
		assert.equal(chosenBlockRadius(settings), null);
		assert.equal(chosenBlockAlignment(settings), null);
	});

	it("chose every other value", () => {
		const { settings } = savedBefore(9, true);
		assert.equal(chosenBlockRadius(settings), 9);
		assert.equal(chosenBlockAlignment(settings), true);
	});
});

describe("choosing", () => {
	it("tells a chosen default from an untouched one, through a save and a load", () => {
		const registry = new CalloutRegistry();
		registry.load(null);
		chooseBlockRadius(registry.settings, 4);
		chooseBlockAlignment(registry.settings, false);
		const again = new CalloutRegistry();
		again.load(registry.toSaveData());
		assert.equal(chosenBlockRadius(again.settings), 4);
		assert.equal(chosenBlockAlignment(again.settings), false);
	});

	it("gives a value back whole: nothing of the choice is left in the settings", () => {
		const settings = fresh();
		for (const radius of [0, 4, 24]) {
			chooseBlockRadius(settings, radius);
			assert.equal(chosenBlockRadius(settings), radius);
			chooseBlockRadius(settings, null);
			assert.deepEqual(settings, DEFAULT_SETTINGS);
		}
		for (const aligned of [true, false]) {
			chooseBlockAlignment(settings, aligned);
			assert.equal(chosenBlockAlignment(settings), aligned);
			chooseBlockAlignment(settings, null);
			assert.deepEqual(settings, DEFAULT_SETTINGS);
		}
	});

	it("draws a chosen 4, in the vault and in the exported snippet, and nothing before that", () => {
		const { registry, css, injector } = harness();
		registry.add(definition({ id: "mine" }));
		const sheets = () => [css.generateGlobalStyleCSS(), buildSnippetCss({ registry, cssInjector: injector })];
		const radii = (sheet: string) =>
			rulesMatching(sheet, '.callout[data-callout="mine"]').flatMap(
				(rule) => valueOf(rule, "border-radius") ?? [],
			);
		for (const sheet of sheets()) assert.deepEqual(radii(sheet), []);
		chooseBlockRadius(registry.settings, 4);
		assert.deepEqual(sheets().map(radii), [["4px !important"], ["4px !important"]]);
	});
});

describe("the style two setups are compared by", () => {
	it("leaves out what nobody chose, so an older version is no different", () => {
		const settings = fresh();
		const before = { globalStyle: settings.globalStyle };
		assert.deepEqual(shownGlobalStyle(before), shownGlobalStyle(settings));
		assert.equal(shownGlobalStyle(before)?.borderRadius, undefined);
		assert.equal(shownGlobalStyle(before)?.alignContentWithTitle, undefined);
		assert.equal(shownGlobalStyle(before)?.titleScale, settings.globalStyle.titleScale);
		assert.equal(shownGlobalStyle({}), undefined);
	});

	it("says a choice, a default-looking one too", () => {
		const settings = fresh();
		chooseBlockRadius(settings, 4);
		chooseBlockAlignment(settings, false);
		assert.equal(shownGlobalStyle(settings)?.borderRadius, 4);
		assert.equal(shownGlobalStyle(settings)?.alignContentWithTitle, false);
	});
});

describe("the Align content switch", () => {
	/** The switch in a vault where Obsidian and the theme draw `aligned`. */
	function playSwitch(aligned: boolean) {
		const settings = fresh();
		const look: BlockLook = { radius: 8, aligned };
		const ctx = { plugin: { settings }, blockLook: { read: () => look } } as unknown as TreeContext;
		const control = ownControls(ctx).get("globalStyle.alignContentWithTitle");
		assert.ok(control);
		return { settings, look, control };
	}

	it("shows what is drawn, whichever that is, until it is flipped", () => {
		for (const drawn of [true, false]) {
			const { settings, look, control } = playSwitch(drawn);
			assert.equal(control.read(), drawn);
			control.write(!drawn);
			assert.equal(chosenBlockAlignment(settings), !drawn);
			look.aligned = !drawn;
			assert.equal(control.read(), !drawn, "a choice stays, whatever Obsidian draws later");
		}
	});

	it("chooses nothing again when it is flipped back", () => {
		for (const drawn of [true, false]) {
			const { settings, control } = playSwitch(drawn);
			control.write(!drawn);
			control.write(drawn);
			assert.deepEqual(settings, DEFAULT_SETTINGS);
		}
	});
});
