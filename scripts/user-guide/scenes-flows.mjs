/** The windows an import, a restore and a conversion go through, opened by their production code. */
import { t } from "../../src/i18n/index.ts";
import { CalloutRegistry } from "../../src/manager/CalloutRegistry.ts";
import { PluginImportModal } from "../../src/settings/pluginImport/PluginImportModal.ts";
import { CALLOUT_MANAGER_IMPORT } from "../../src/settings/pluginImport/calloutManagerImportSource.ts";
import { processImportedJSON } from "../../src/settings/sections/backupImport.ts";
import { VERSION_HISTORY_PAGE } from "../../src/settings/declarative/versionHistoryPage.ts";
import { PortableConversionView } from "../../src/portable/PortableConversionView.ts";
import { PORTABLE_CONVERSION_ICON_ID } from "../../src/icons/uiIcons.ts";
import { mountSettings, openModal, settingsContext, waitFor } from "./fixture-host.mjs";
import { conversionSources, recoveryFixture, seedCallouts, syntheticVault } from "./scenes-sidebars.mjs";
import { sidebarWindow } from "./sidebarWindow.mjs";
import { settleMascots } from "./mascotStill.mjs";

async function pluginImport(plugin) {
	// What Callout Manager keeps in its own folder of the vault.
	plugin.seedNote(".obsidian/plugins/callout-manager/data.json", JSON.stringify({
		callouts: {
			custom: ["recipe", "reading", "idea"],
			settings: { recipe: [{ changes: { color: "233, 151, 63", icon: "lucide-chef-hat" } }] },
		},
	}));
	const modal = new PluginImportModal(settingsContext(plugin), CALLOUT_MANAGER_IMPORT);
	const scene = openModal(modal, {
		title: "Import from Callout Manager",
		description: "The Callout Manager import window, which found three callouts in this vault and also takes pasted styles.",
	});
	await waitFor(() => modal.contentEl.textContent.includes("3"), "the callouts found in the vault");
	return scene;
}

/** The question asked before a clean backup file is applied. */
function confirmationScene(metadata) {
	return async () => {
		await waitFor(() => document.querySelector(".modal-container.mod-confirmation .modal"), "the question");
		document.querySelector(".modal-container.mod-confirmation .modal").id = "guide-scene";
		return { selector: "#guide-scene", ...metadata };
	};
}

async function importConfirm(plugin) {
	// A backup made in another vault: one callout this vault has, two it does not.
	const other = new CalloutRegistry();
	other.load(null);
	const note = other.getReal("note");
	for (const [id, displayName] of [["project", "Project note"], ["recipe", "Recipe"], ["reading", "Reading"]]) {
		other.add({ ...note, id, displayName, aliases: [], builtIn: false, source: "user" });
	}
	seedCallouts(plugin);
	const file = new File([other.exportToJSONv2()], "callout-studio-export.json", { type: "application/json" });
	void processImportedJSON(settingsContext(plugin), file);
	return confirmationScene({
		title: "Check an import before it happens",
		description: "The question before a backup is imported, which says how many callouts will be added, how many replaced and how many groups of settings restored. Nothing is imported.",
	})();
}

async function restoreConfirm(plugin) {
	recoveryFixture(plugin);
	mountSettings(plugin, { path: [VERSION_HISTORY_PAGE] });
	const page = document.querySelector("#guide-scene");
	await waitFor(() => page.querySelector(".cs-recovery-restore-btn:not(.cs-btn-disabled)"), "a version to restore");
	page.querySelector(".cs-recovery-restore-btn:not(.cs-btn-disabled)").click();
	page.remove();
	const scene = await confirmationScene({
		title: "Restore an earlier version",
		description: "The question before an earlier version is restored, which names the version and says how many things will change. Nothing is restored.",
	})();
	settleMascots(700);
	return scene;
}

async function conversionConfirm(plugin) {
	syntheticVault(plugin, conversionSources);
	const root = sidebarWindow({ cls: "cs-portable-view", icon: PORTABLE_CONVERSION_ICON_ID, label: t("portable.reviewTitle"), height: 600 });
	const view = new PortableConversionView({ app: plugin.app }, 0, 0);
	// The view listens on the element it was built with, so that one moves into the sidebar.
	view.contentEl.className = root.className;
	root.replaceWith(view.contentEl);
	await view.onOpen();
	const content = view.contentEl;
	await waitFor(() => content.querySelector('[data-action="convert"]:not(.cs-btn-disabled)'), "the conversion plan");
	content.querySelector('[data-action="convert"]').click();
	const scene = await confirmationScene({
		title: "Confirm the conversion",
		description: "The last question before notes are converted, with the number of callouts and files. Nothing is converted.",
	})();
	// The sidebar behind the question is not part of this picture.
	document.querySelectorAll(".guide-window").forEach(el => el.remove());
	settleMascots(700);
	return scene;
}

export const scenes = {
	"import-plugin": pluginImport,
	"import-confirm": importConfirm,
	"restore-confirm": restoreConfirm,
	"conversion-confirm": conversionConfirm,
};
