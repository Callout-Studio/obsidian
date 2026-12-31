/**
 * tests/declarativeControlBinding.test.ts — a declarative control saves the
 * plugin's way, never Obsidian's (settings/declarative/controlBinding.ts and
 * the settings tab's `get/setControlValue` overrides).
 *
 * Obsidian's default `setControlValue` writes `plugin.settings[key]` and calls
 * `plugin.saveData(plugin.settings)`, which in Callout Studio would overwrite
 * data.json with the settings alone and lose every callout. These tests pin
 * the replacement: dotted keys into the nested settings, a refusal while saving is
 * paused, an announcement only for what was written, and the same for a control that
 * reads and writes by itself. That every control of the real
 * settings goes this way is in e2e/stories/savingPaused.e2e.ts and globalStyle.e2e.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSettingAt, writeControlValue, writeSettingAt } from "../src/settings/declarative/controlBinding";

/** Settings nested the way the plugin's are. */
function nestedSettings() {
	return { language: "en", globalStyle: { block: { alignContentWithTitle: false } } };
}

/** A plugin that records, in order, every announcement and every save. */
function recordingPlugin(paused = false) {
	const log: string[] = [];
	const plugin = {
		settings: nestedSettings(),
		settingsWriter: { isFrozen: paused },
		registry: {
			settingsChanged: () => {
				log.push("settingsChanged");
			},
		},
		saveData: async () => {
			log.push("saveData");
		},
	};
	return { plugin, log };
}

describe("dotted keys", () => {
	it("read and write nested fields", () => {
		const settings = nestedSettings();
		assert.equal(readSettingAt(settings, "language"), "en");
		assert.equal(readSettingAt(settings, "globalStyle.block.alignContentWithTitle"), false);
		assert.equal(writeSettingAt(settings, "globalStyle.block.alignContentWithTitle", true), true);
		assert.equal(settings.globalStyle.block.alignContentWithTitle, true);
	});

	it("refuse a key the settings do not have, rather than invent it", () => {
		const settings = nestedSettings();
		assert.equal(readSettingAt(settings, "globalStyle.nope.field"), undefined);
		assert.equal(writeSettingAt(settings, "globalStyle.nope.field", 1), false);
		assert.equal(writeSettingAt(settings, "globalStyle.block.typo", 1), false);
		assert.deepEqual(settings, nestedSettings());
	});
});

describe("writeControlValue", () => {
	it("writes, then announces", () => {
		const { plugin, log } = recordingPlugin();
		writeControlValue(plugin, "language", "he", {
			announce: () => log.push(`announce ${plugin.settings.language}`),
			onRefused: () => log.push("refused"),
		});
		assert.deepEqual(log, ["announce he"]);
	});

	it("refuses while saving is paused: nothing written, nothing announced", () => {
		const notices: string[] = [];
		(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
		try {
			const { plugin, log } = recordingPlugin(true);
			writeControlValue(plugin, "language", "he", {
				announce: () => log.push("announce"),
				onRefused: (key) => log.push(`refused ${key}`),
			});
			assert.deepEqual(log, ["refused language"]);
			assert.equal(plugin.settings.language, "en");
			assert.equal(notices.length, 1, "the user is told why");
		} finally {
			delete (globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__;
		}
	});

	it("lets a control with its own way to write do the writing, but not while saving is paused", () => {
		for (const paused of [false, true]) {
			const { plugin, log } = recordingPlugin(paused);
			const own = { read: () => "", write: (value: unknown) => log.push(`wrote ${String(value)}`) };
			const hooks = { announce: () => log.push("announce"), onRefused: () => log.push("refused") };
			writeControlValue(plugin, "language", "he", hooks, own);
			assert.deepEqual(log, paused ? ["refused"] : ["wrote he", "announce"]);
			assert.equal(plugin.settings.language, "en", "and nothing else writes the field");
		}
	});

	it("announces nothing for a key the settings do not have", () => {
		const { plugin, log } = recordingPlugin();
		writeControlValue(plugin, "nope", 1, {
			announce: () => log.push("announce"),
			onRefused: () => log.push("refused"),
		});
		assert.deepEqual(log, []);
	});
});
