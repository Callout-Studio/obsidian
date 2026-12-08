/** Offline documentation fixtures: the plugin owns every illustrated control. */
import { installDomHelpers } from "obsidian";
import { CalloutEditor } from "../../src/settings/CalloutEditor.ts";
import { setLocale } from "../../src/i18n/index.ts";
import { UI_ICON_CONTENT } from "../../src/icons/uiIcons.ts";
import { scenes as designScenes } from "./scenes-design.mjs";
import { scenes as managementScenes } from "./scenes-management.mjs";
import { scenes as sidebarScenes } from "./scenes-sidebars.mjs";
import { scenes as webScenes } from "./scenes-web.mjs";
import { scenes as formatScenes } from "./scenes-formats.mjs";
import { scenes as integrationScenes } from "./scenes-integration.mjs";
import { scenes as settingsScenes } from "./scenes-settings.mjs";
import { scenes as menuScenes } from "./scenes-menus.mjs";
import { scenes as pickerScenes } from "./scenes-pickers.mjs";
import { scenes as flowScenes } from "./scenes-flows.mjs";
import { makeHost } from "./fixture-host.mjs";
import { mountSettingsPage } from "./settingsPage.mjs";
import "./mascotStill.mjs";

const mounts = { "create-settings": mountSettings, "create-editor": mountEditor, ...designScenes, ...managementScenes, ...sidebarScenes, ...webScenes, ...formatScenes, ...integrationScenes, ...settingsScenes, ...menuScenes, ...pickerScenes, ...flowScenes };
export const sceneNames = Object.keys(mounts);

/** The settings' main page, whose first box holds My callout types (its + adds a callout). */
function mountSettings(plugin) {
	return mountSettingsPage(plugin, {
		title: "Add a callout in settings",
		description: "Callout Studio's settings as Obsidian draws them, on a fresh setup in the default dark theme. Open My callout types and its + opens the editor.",
	});
}

function mountEditor(plugin) {
	const editor = new CalloutEditor(plugin, undefined, { seedDisplayName: "Project note" });
	editor.open();
	editor.modalEl.setAttribute("id", "guide-scene");
	return {
		selector: "#guide-scene", title: "Create a Project note callout",
		description: "The actual CalloutEditor form with Project note as the display name and project note as the primary ID. The plugin's Reading view fallback renders the three preview forms through its real postprocessor and generated CSS.",
	};
}

/** `options` is for a scene another picture reuses with a change (the website's Version history); the guide passes none. */
export async function mountScene(name, options) {
	// The plugin's own icons, which it registers with Obsidian, beside Obsidian's.
	globalThis.__CS_GUIDE_GLYPHS__ = { ...globalThis.__CS_GUIDE_GLYPHS__, ...UI_ICON_CONTENT };
	installDomHelpers();
	setLocale("en");
	document.body.className = "theme-dark is-desktop";
	const plugin = makeHost();
	const mount = mounts[name];
	if (!mount) throw new Error(`Unknown user-guide scene: ${name}`);
	const metadata = await mount(plugin, options);
	await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	await document.fonts.ready;
	return metadata;
}
