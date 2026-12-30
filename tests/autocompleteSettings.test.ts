/**
 * tests/autocompleteSettings.test.ts — the saved settings of Autocomplete and metadata
 * (`settingsMerge.ts`, `metadataWordInput.ts`): the switches come back as saved, a
 * missing group is the defaults, a list of words is cleaned the way typing cleans one,
 * and the old `autocomplete` group, which released builds rewrite, decides nothing.
 *
 * What the switches do to the lists is tested in the real Obsidian:
 * e2e/stories/autocomplete.e2e.ts and themes.e2e.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_SETTINGS, MAX_METADATA_WORD_LENGTH, MAX_METADATA_WORDS } from "../src/constants";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { resetInventory } from "../src/settings/resetInventory";
import { sanitizeMetadataWords } from "../src/utils/metadataWordInput";
import { mergeSavedSettings } from "../src/utils/settingsMerge";

describe("the saved Autocomplete settings", () => {
	it("are all on, with no words, when the file has none", () => {
		assert.deepEqual(mergeSavedSettings({}).suggestions, DEFAULT_SETTINGS.suggestions);
		assert.deepEqual(DEFAULT_SETTINGS.suggestions, {
			callouts: true,
			themeCallouts: true,
			metadata: true,
			themeMetadata: true,
			metadataWords: [],
		});
	});

	it("come back as saved", () => {
		const saved = {
			callouts: false,
			themeCallouts: false,
			metadata: false,
			themeMetadata: false,
			metadataWords: ["wide", "50"],
		};
		assert.deepEqual(mergeSavedSettings({ suggestions: saved }).suggestions, saved);
	});

	it("are not decided by the old autocomplete group, which released builds rewrite to true", () => {
		const legacy = { enabled: false } as unknown as typeof DEFAULT_SETTINGS.autocomplete;
		const merged = mergeSavedSettings({ autocomplete: legacy });
		assert.equal(merged.suggestions.callouts, true);
		assert.equal(merged.autocomplete.enabled, true, "the old group still says true, for those builds");
	});

	it("clean a list of words the way typing does", () => {
		assert.deepEqual(
			sanitizeMetadataWords([
				"wide",
				" [50] ",
				"a|b c",
				"wide",
				7,
				null,
				"",
				"x".repeat(MAX_METADATA_WORD_LENGTH + 1),
				"Wide",
			]),
			["wide", "50", "a", "b", "c", "Wide"],
		);
		assert.deepEqual(sanitizeMetadataWords("wide"), [], "not a list: no words");
		const many = Array.from({ length: MAX_METADATA_WORDS + 5 }, (_, i) => `w${i}`);
		assert.equal(sanitizeMetadataWords(many).length, MAX_METADATA_WORDS);
	});

	it("go back to the defaults on Reset everything, and the reset says so first", () => {
		const registry = new CalloutRegistry();
		registry.load(null);
		const label = "settings.resetItemAutocomplete";
		assert.ok(!resetInventory(registry).restored.some((row) => row.labelKey === label));
		registry.settings.suggestions.metadataWords = ["wide"];
		assert.ok(resetInventory(registry).restored.some((row) => row.labelKey === label));
		registry.settings.suggestions.metadataWords = [];
		registry.settings.metadataColors.enabled = false;
		assert.ok(
			resetInventory(registry).restored.some((row) => row.labelKey === label),
			"metadata colours count too",
		);
		registry.settings.suggestions.callouts = false;
		registry.resetAll();
		assert.deepEqual(registry.settings.suggestions, DEFAULT_SETTINGS.suggestions);
		assert.equal(registry.settings.metadataColors.enabled, true);
	});
});
