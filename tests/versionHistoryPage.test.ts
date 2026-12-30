/**
 * Version history: every earlier setup, newest first, whether it was kept on
 * this device, in the vault's backups folder, or left behind by a sync
 * service, drawn as a timeline on a page of the settings (declarative/
 * versionHistoryPage.ts). Each local day is a heading on the rail, and each
 * version a card after it with its time and dot; a setup kept in several places
 * is one card. Each card is named by why it was kept, and says how far it is
 * from now. Restoring asks first and is unavailable while saving is paused;
 * viewing and deleting remain available.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";
import type { App } from "obsidian";
import { Notice } from "./support/obsidianStub";
import type { PluginData } from "../src/types";
import { VersionHistoryPage } from "../src/settings/declarative/versionHistoryPage";
import type { TreeContext } from "../src/settings/declarative/types";
import type { RecoverySource, SettingsRecoveryService } from "../src/manager/settingsRecoveryService";
import { mergeVersions, type SetupVersion } from "../src/manager/setupVersions";
import { en } from "../src/i18n/en";
import { he } from "../src/i18n/he";
import { getLocale, registerLocale, setLocale, t } from "../src/i18n";
import { versionName, versionTime } from "../src/settings/versionRow";
import { fakeDom, type FakeElement } from "./support/fakeDom";
import { stubConfirm } from "./support/importSafetyStubs";

const older: Partial<PluginData> = { callouts: [] };
const same: Partial<PluginData> = { version: 5 };

interface Options {
	frozen?: boolean;
	locale?: "en" | "he";
	/** What deleting answers: whether every copy went. */
	removes?: boolean;
	/** Whether the host keeps versions at all. */
	recovery?: boolean;
}

/** The context the page is built with: only the plugin's recovery service and writer matter to it. */
function context(sources: RecoverySource[], options: Options = {}) {
	const restored: unknown[] = [];
	const removed: SetupVersion[] = [];
	let listed = 0;
	const recovery = {
		listVersions: () => {
			listed++;
			return Promise.resolve(mergeVersions(sources));
		},
		differences: () => (data: unknown) => ({ callouts: 1, changed: data === same ? 0 : 2 }),
		restore: (data: unknown) => {
			restored.push(data);
			return Promise.resolve("restored" as const);
		},
		removeVersion: (version: SetupVersion) => {
			removed.push(version);
			return Promise.resolve(options.removes ?? true);
		},
	} as unknown as SettingsRecoveryService;
	const plugin = {
		recovery: options.recovery === false ? undefined : recovery,
		settingsWriter: { isFrozen: options.frozen ?? false },
	};
	const ctx = { app: {} as App, plugin } as unknown as TreeContext;
	return { ctx, restored, removed, listed: () => listed };
}

function open(sources: RecoverySource[], options: Options = {}) {
	fakeDom.light();
	const previousLocale = getLocale();
	if (options.locale === "he") registerLocale("he", he);
	setLocale(options.locale ?? "en");
	const host = context(sources, options);
	const page = new VersionHistoryPage(host.ctx);
	page.display();
	const contentEl = page.containerEl as unknown as FakeElement;
	fakeDom.document.body.appendChild(page.rootEl as unknown as FakeElement);
	const rows = (): FakeElement[] => contentEl.querySelectorAll(".cs-recovery-row");
	const icons = (tooltip: string, within: FakeElement = contentEl): FakeElement[] =>
		within.querySelectorAll(".clickable-icon").filter((el) => el.dataset.csTooltip === tooltip);
	const buttons = (label: string): FakeElement[] =>
		contentEl.querySelectorAll(".clickable-icon").filter((el) => el.dataset.csText === label);
	const name = (row: FakeElement) => row.querySelector(".cs-version-name");
	/** The timeline's parts in order: each day's heading text, then its cards. */
	const timeline = () =>
		contentEl
			.querySelector(".cs-recovery-rows")
			?.children.map((child) => (child.hasClass("cs-recovery-day") ? child.textContent : "row")) ?? [];
	return {
		page,
		contentEl,
		restored: host.restored,
		removed: host.removed,
		rows,
		icons,
		buttons,
		name,
		timeline,
		listed: host.listed,
		destroy: () => {
			page.hide();
			(page.rootEl as unknown as FakeElement).remove();
			setLocale(previousLocale);
		},
	};
}

const history: RecoverySource = {
	kind: "history",
	time: Date.UTC(2026, 8, 20, 9),
	path: null,
	historyHash: "h1",
	origin: "this-device",
	data: older,
	reason: "edit",
};
const unchanged: RecoverySource = {
	kind: "backup",
	time: Date.UTC(2026, 8, 21, 9),
	path: "b/data-x.json",
	historyHash: null,
	origin: "other-device",
	data: same,
	reason: "before-import",
};
const unreadable: RecoverySource = {
	kind: "copy",
	time: null,
	path: ".obsidian/plugins/callout-studio/data 2.json",
	historyHash: null,
	origin: null,
	data: null,
};

describe("Version history, the row that opens the page", () => {});

describe("Version history page", () => {
	for (const locale of ["en", "he"] as const) {
		it(`uses the automatic category for an unexplained mixed version whose newest copy is from sync, in ${locale}`, async () => {
			const table = locale === "he" ? he : en;
			const local: RecoverySource = { ...history, reason: undefined };
			const copy: RecoverySource = { ...unreadable, time: history.time! + 1000, data: older };
			const h = open([local, copy], { locale });
			try {
				await setImmediate();
				assert.equal(h.rows().length, 1);
				assert.equal(h.name(h.rows()[0]!)?.textContent, table["versions.category.automatic"]);
				assert.ok(!h.contentEl.textContent.includes("data 2.json"));
				assert.equal(
					h.rows()[0]!.querySelector(".cs-recovery-time")?.getAttribute("datetime"),
					new Date(copy.time!).toISOString(),
				);
			} finally {
				h.destroy();
			}
		});
	}

	it("draws nothing when a late answer arrives after the page was left", async () => {
		const h = open([history]);
		h.page.hide();
		await setImmediate();
		assert.equal(h.rows().length, 0, "the list is gone with the page, and the answer finds nowhere to go");
		h.destroy();
	});

	it("deletes every available copy only after a yes, warning when file deletion may sync", async () => {
		const confirm = stubConfirm(true);
		const backup: RecoverySource = { ...unchanged, data: { callouts: [] } };
		const copy: RecoverySource = { ...unreadable, time: Date.UTC(2026, 8, 19), data: { callouts: [] } };
		const h = open([history, backup, copy]);
		try {
			await setImmediate();
			assert.equal(h.rows().length, 1);
			h.icons(en["recovery.delete"]!)[0]!.fire("click");
			await setImmediate();
			assert.deepEqual(confirm.asked, [en["versions.deleteTitle"]]);
			const message = confirm.messages[0] as string;
			assert.equal(typeof message, "string");
			const version = mergeVersions([history, backup, copy])[0]!;
			assert.equal(
				message,
				[t("versions.deleteAvailableBody"), t("versions.deleteSyncedFiles"), t("versions.deleteFinal")].join(
					"\n",
				),
			);
			assert.deepEqual(confirm.subtitles, [
				t("versions.subtitle", { name: versionName(version), when: versionTime(version.time) }),
			]);
			assert.ok(!message.includes("data 2.json"), "internal filenames are not shown");
			assert.equal(h.removed.length, 1);
			assert.equal(h.removed[0]!.copies.length, 3, "one row, one version: every copy goes");
			assert.ok(String(Notice.last?.message).startsWith("Deleted “"));
			assert.equal(h.listed(), 2, "the list is read again");
		} finally {
			confirm.restore();
			h.destroy();
		}
	});

	for (const [source, warns] of [
		[history, false],
		[unchanged, true],
		[unreadable, true],
	] as const) {
		it(`includes a sync-deletion warning only when deleting files: ${source.kind}`, async () => {
			const confirm = stubConfirm(true);
			const h = open([source]);
			try {
				await setImmediate();
				h.icons(en["recovery.delete"]!)[0]!.fire("click");
				await setImmediate();
				assert.equal((confirm.messages[0] as string).includes(en["versions.deleteSyncedFiles"]!), warns);
				assert.equal(h.removed.length, 1);
			} finally {
				confirm.restore();
				h.destroy();
			}
		});
	}

	it("says what was left when some copies could not be deleted", async () => {
		const confirm = stubConfirm(true);
		const h = open([history], { removes: false });
		try {
			await setImmediate();
			h.icons(en["recovery.delete"]!)[0]!.fire("click");
			await setImmediate();
			assert.equal(String(Notice.last?.message), en["versions.deleteFailed"]);
			assert.equal(h.listed(), 2);
		} finally {
			confirm.restore();
			h.destroy();
		}
	});

	it("offers nothing to restore while saving is paused, and says why", async () => {
		const h = open([history], { frozen: true });
		try {
			await setImmediate();
			assert.ok(h.contentEl.textContent.includes(en["versions.pausedHint"]!));
			const restore = h.buttons(en["recovery.restore"]!)[0]!;
			assert.equal(restore.getAttribute("aria-disabled"), "true");
			restore.fire("click");
			await setImmediate();
			assert.deepEqual(h.restored, []);
			assert.equal(String(Notice.last?.message), en["notice.blockedWhilePaused"], "the dimmed button says why");
			assert.equal(h.icons(en["recovery.details.view"]!).length, 1, "viewing details still works");
		} finally {
			h.destroy();
		}
	});
});
