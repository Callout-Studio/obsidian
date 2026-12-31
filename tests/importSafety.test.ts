/**
 * A Callout Studio import replaces same-id callouts and whole setting groups.
 * It used to do that without a word when the file validated cleanly, with no
 * way back, even while saving was paused — and an older export reset every
 * setting group it predated to the shipped defaults. These pin the guardrails.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { App } from "obsidian";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { processImportedJSON } from "../src/settings/sections/backupImport";
import type { SettingsContext } from "../src/settings/sections/types";
import { t } from "../src/i18n";
import { en } from "../src/i18n/en";
import {
	chooseBlockAlignment,
	chooseBlockRadius,
	chosenBlockAlignment,
	chosenBlockRadius,
} from "../src/utils/blockStyleChoice";
import { definition } from "./support/discoveryHarness";
import { memoryVault, PLUGIN_MANIFEST, savingWriter, stubConfirm } from "./support/importSafetyStubs";

(globalThis as { __CS_ICON_IDS__?: string[] }).__CS_ICON_IDS__ = ["lucide-pencil", "pencil"];

function vault(edit: (registry: CalloutRegistry) => void = () => {}): CalloutRegistry {
	const registry = new CalloutRegistry();
	registry.load(null);
	edit(registry);
	return registry;
}

function run(registry: CalloutRegistry, writer = savingWriter()) {
	const notices: string[] = [];
	(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
	const files = memoryVault();
	let saves = 0;
	const ctx = {
		app: {} as App,
		plugin: {
			registry,
			app: files.app,
			manifest: PLUGIN_MANIFEST,
			settingsWriter: writer,
			customCommands: { syncAll: () => {} },
			saveSettings: () => {
				saves++;
				return Promise.resolve();
			},
			refreshRenderModes: () => {},
			ensureIconArtworkFor: () => Promise.resolve(),
		},
		redraw: () => {},
	} as unknown as SettingsContext;
	return {
		ctx,
		notices,
		files: files.files,
		get saves() {
			return saves;
		},
	};
}

const fileOf = (json: string) => new File([json], "backup.json", { type: "application/json" });

describe("importing a Callout Studio backup", () => {
	it("leaves setting groups an older export does not carry as they are", async () => {
		const confirm = stubConfirm(true);
		try {
			const target = vault((r) => {
				r.settings.headingCallouts.enabled = false;
				r.settings.language = "he";
			});
			const file = JSON.parse(
				vault((r) => {
					r.settings.globalStyle.borderRadius = 9;
				}).exportToJSONv2(),
			) as { settings: Record<string, unknown> };
			delete file.settings.headingCallouts;
			delete file.settings.language;
			const h = run(target);
			await processImportedJSON(h.ctx, fileOf(JSON.stringify(file)));
			assert.equal(
				target.settings.headingCallouts.enabled,
				false,
				"a group the file lacks was reset to its default",
			);
			assert.equal(target.settings.language, "he", "a group the file lacks was reset to its default");
			assert.equal(target.settings.globalStyle.borderRadius, 9, "a group the file carries was not restored");
		} finally {
			confirm.restore();
		}
	});

	it("takes an older export's rounding and alignment as that vault had them, not as this one chose", async () => {
		const confirm = stubConfirm(true);
		try {
			const target = vault((r) => {
				chooseBlockRadius(r.settings, 4);
				chooseBlockAlignment(r.settings, false);
			});
			// Up to 3.3.0 an untouched vault saved a 4 and an alignment that is off.
			const file = JSON.parse(vault().exportToJSONv2()) as { settings: Record<string, unknown> };
			delete file.settings.blockStyleChosen;
			await processImportedJSON(run(target).ctx, fileOf(JSON.stringify(file)));
			assert.equal(chosenBlockRadius(target.settings), null);
			assert.equal(chosenBlockAlignment(target.settings), null);
		} finally {
			confirm.restore();
		}
	});

	it("counts the global style as one group, with what was chosen in it", async () => {
		const confirm = stubConfirm(false);
		try {
			const { settings, ...file } = JSON.parse(vault().exportToJSONv2()) as { settings: Record<string, unknown> };
			const { globalStyle, blockStyleChosen } = settings;
			assert.ok(blockStyleChosen);
			const style = { ...file, callouts: [], settings: { globalStyle, blockStyleChosen } };
			await processImportedJSON(run(vault()).ctx, fileOf(JSON.stringify(style)));
			assert.deepEqual(confirm.messages, [t("import.confirmSummary", { added: 0, replaced: 0, settings: 1 })]);
		} finally {
			confirm.restore();
		}
	});

	it("applies nothing while saving is paused", async () => {
		const confirm = stubConfirm(true);
		try {
			const target = vault((r) => {
				r.add(definition({ id: "mine", displayName: "Before" }));
			});
			const source = vault((r) => {
				r.add(definition({ id: "mine", displayName: "After" }));
			});
			const h = run(target, { ...savingWriter(), isFrozen: true });
			await processImportedJSON(h.ctx, fileOf(source.exportToJSONv2()));
			assert.equal(target.get("mine")?.displayName, "Before");
			assert.ok(h.notices.includes(en["notice.blockedWhilePaused"]!));
		} finally {
			confirm.restore();
		}
	});

	it("says the import is not saved when the settings file does not hold it", async () => {
		const confirm = stubConfirm(true);
		try {
			const target = vault();
			const source = vault((r) => {
				r.add(definition({ id: "new-one", displayName: "New" }));
			});
			const h = run(target, { ...savingWriter(), persists: () => false });
			await processImportedJSON(h.ctx, fileOf(source.exportToJSONv2()));
			assert.ok(h.notices.includes(en["import.notSaved"]!), "a failed save was reported as an import");
			assert.ok(!h.notices.some((notice) => notice.startsWith("Imported")));
		} finally {
			confirm.restore();
		}
	});
});
