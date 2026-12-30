/**
 * "Reset everything" empties the whole setup, and the save after it replaces
 * this device's recovery copy too, so nothing on the device remembers what was
 * there. It used to do that behind a button labelled Delete, with no copy taken
 * first, while saving was paused, and it reported success whether or not the
 * settings file ever held the reset. These pin the guardrails.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Setting, type App, type ButtonComponent } from "obsidian";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { dangerZoneGroup } from "../src/settings/declarative/mainPageGroups";
import type { CsRender, TreeContext } from "../src/settings/declarative/types";
import type { SettingsContext } from "../src/settings/sections/types";
import { t } from "../src/i18n";
import { en } from "../src/i18n/en";
import { definition } from "./support/discoveryHarness";
import { fakeDom } from "./support/fakeDom";
import { failWrites, memoryVault, PLUGIN_MANIFEST, savingWriter, stubConfirm } from "./support/importSafetyStubs";

function setup(writer = savingWriter()) {
	const notices: string[] = [];
	(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
	const registry = new CalloutRegistry();
	registry.load(null);
	registry.add(definition({ id: "mine", displayName: "Mine" }));
	const own = memoryVault();
	let saves = 0;
	const ctx = {
		app: { vault: { getMarkdownFiles: () => [] } } as unknown as App,
		plugin: {
			registry,
			app: own.app,
			manifest: PLUGIN_MANIFEST,
			settingsWriter: writer,
			cssInjector: { inject: () => {} },
			saveSettings: () => {
				saves++;
				return Promise.resolve();
			},
		},
		redraw: () => {},
	} as unknown as SettingsContext;
	const backups = () => [...own.files.entries()].filter(([path]) => /\/backups\/data-/.test(path));
	return {
		ctx,
		registry,
		notices,
		writer,
		own,
		backups,
		get saves() {
			return saves;
		},
	};
}

/** The Reset everything button's click handler, as the settings page's Danger zone wires it. */
function resetButton(ctx: SettingsContext): () => Promise<void> {
	const root = fakeDom.document.body.createDiv();
	const original = Object.getOwnPropertyDescriptor(Setting.prototype, "addButton")!;
	let reset: (() => Promise<void>) | undefined;
	try {
		Setting.prototype.addButton = function (callback): Setting {
			let label = "";
			const button = {
				buttonEl: root.createEl("button"),
				setButtonText(text: string) {
					label = text;
					return this;
				},
				setDestructive() {
					return this;
				},
				setCta() {
					return this;
				},
				onClick(action: () => Promise<void>) {
					if (label === t("settings.resetAllButton")) reset = action;
					return this;
				},
			} as unknown as ButtonComponent;
			callback(button);
			return this;
		};
		const resetRow = dangerZoneGroup(ctx as TreeContext).items?.find(
			(row) => row.id === "reset-everything",
		) as CsRender;
		resetRow.render(new Setting(root as unknown as HTMLElement), undefined as never);
	} finally {
		Object.defineProperty(Setting.prototype, "addButton", original);
		root.remove();
	}
	assert.ok(reset, "the row draws a Reset everything button");
	return reset;
}

/** The text of every `tag` element in a confirmation message, in order. */
function textsOf(message: unknown, tag: "LI" | "P"): string[] {
	type Node = { tagName?: string; childNodes?: Node[]; textContent: string };
	const found: string[] = [];
	const walk = (node: Node): void => {
		if (node.tagName === tag) found.push(node.textContent);
		node.childNodes?.forEach(walk);
	};
	walk(message as Node);
	return found;
}

describe("Reset everything", () => {
	it("draws no reminder when nothing is deleted, only settings going back to defaults", async () => {
		const confirm = stubConfirm(false);
		try {
			const h = setup();
			h.registry.remove("mine");
			h.registry.settings.fallbackCalloutId = "tip";
			await resetButton(h.ctx)();
			assert.equal(
				confirm.subtitles[0],
				en["settings.resetSubtitleDefaults"],
				"the heading says what happens instead",
			);
			const paragraphs = textsOf(confirm.messages[0], "P");
			assert.ok(!paragraphs.includes(en["settings.resetIntro"]!), "a reminder about what is deleted, with none");
			assert.ok(paragraphs.includes(en["settings.resetRestores"]!));
		} finally {
			confirm.restore();
		}
	});

	it("refuses while saving is paused, before asking anything", async () => {
		const confirm = stubConfirm(true);
		try {
			const h = setup({ ...savingWriter(), isFrozen: true });
			await resetButton(h.ctx)();
			assert.deepEqual(confirm.asked, []);
			assert.equal(h.registry.has("mine"), true);
			assert.equal(h.backups().length, 0);
			assert.ok(h.notices.includes(en["notice.blockedWhilePaused"]!));
		} finally {
			confirm.restore();
		}
	});

	it("resets nothing when saving paused while the dialog was open", async () => {
		const h = setup();
		const confirm = stubConfirm(() => {
			h.writer.isFrozen = true;
			return true;
		});
		try {
			await resetButton(h.ctx)();
			assert.equal(h.registry.has("mine"), true);
			assert.equal(h.saves, 0);
			assert.ok(h.notices.includes(en["notice.blockedWhilePaused"]!));
		} finally {
			confirm.restore();
		}
	});

	it("resets nothing when the backup cannot be saved", async () => {
		const confirm = stubConfirm(true);
		const error = console.error;
		console.error = () => {};
		try {
			const h = setup();
			failWrites(h.own.app);
			await resetButton(h.ctx)();
			assert.equal(h.registry.has("mine"), true);
			assert.equal(h.saves, 0);
			assert.ok(h.notices.includes(en["settings.resetBackupFailed"]!));
		} finally {
			confirm.restore();
			console.error = error;
		}
	});

	it("does not claim success when the settings file does not hold the reset", async () => {
		const confirm = stubConfirm(true);
		try {
			const h = setup({ ...savingWriter(), persists: () => false });
			await resetButton(h.ctx)();
			assert.ok(h.notices.includes(en["settings.resetNotSaved"]!));
			assert.ok(!h.notices.includes(en["notice.resetAllDone"]!), "a reset that was not saved was reported done");
		} finally {
			confirm.restore();
		}
	});
});
