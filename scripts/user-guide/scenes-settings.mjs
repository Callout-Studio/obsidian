/** Settings pages and boxes, drawn by Obsidian's renderer from the plugin's own tree. */
import { CALLOUT_LIST_PAGES } from "../../src/settings/declarative/calloutListPage.ts";
import { CALLOUT_PAGES } from "../../src/settings/declarative/calloutPages.ts";
import { PALETTES_PAGE } from "../../src/settings/declarative/palettesPage.ts";
import { AUTOCOMPLETE_PAGE } from "../../src/settings/declarative/autocompletePage.ts";
import { STYLE_PAGES } from "../../src/settings/declarative/stylePages.ts";
import { armCompetitorImportBanner } from "../../src/settings/competitorImportState.ts";
import { refreshWebOffer } from "../../src/manager/web/webOffer.ts";
import { derivePaletteFromColor } from "../../src/utils/colorUtils.ts";
import { mountSettings, seedExample, waitFor } from "./fixture-host.mjs";
import { recoveryFixture, seedCallouts } from "./scenes-sidebars.mjs";
import { settleMascots } from "./mascotStill.mjs";

function builtInList(plugin) {
	return mountSettings(plugin, {
		path: [CALLOUT_LIST_PAGES.builtIn],
		title: "Browse the built-in callouts",
		description: "The Built-in callouts page lists Obsidian's thirteen callouts, each with its icon, name, IDs and aliases, color circles and buttons. Note carries the Default tag of the fallback callout.",
	});
}

function myTypes(plugin) {
	seedExample(plugin, { id: "project note", displayName: "Project note" });
	seedExample(plugin, { id: "meeting", displayName: "Meeting", icon: { type: "lucide", value: "users" }, colorDark: "#60a5fa", colorLight: "#2563eb" });
	return mountSettings(plugin, {
		path: [CALLOUT_PAGES.mine],
		title: "My callout types",
		description: "The My callout types page with two example callouts, the + button that adds a callout above the list, the search field, and Scan for callouts below.",
	});
}

function autocompleteSettings(plugin) {
	plugin.settings.suggestions.metadataWords = ["center", "50"];
	return mountSettings(plugin, {
		path: [AUTOCOMPLETE_PAGE.page],
		title: "Autocomplete and metadata settings",
		description: "The Autocomplete and metadata page: the Callouts box for the list that opens after [!, and the Metadata box for colors and the list after the pipe, with two words of the user's own.",
	});
}

function paletteList(plugin) {
	plugin.settings.customPalettes = [
		["ocean", "Ocean", "#3db8d3"],
		["sunset", "Sunset", "#ff7d63"],
		["comic-red", "Comic Red", "#e05d7c"],
	].map(([id, name, baseColor]) => ({ id, name, baseColor, bgIntensity: 0.18, ...derivePaletteFromColor(baseColor, 0.18) }));
	return mountSettings(plugin, {
		path: [PALETTES_PAGE.page],
		title: "Saved color palettes",
		description: "The Saved color palettes page lists three example palettes with their color circles, edit and delete buttons, and the + button that adds a new one.",
	});
}

function globalRows(plugin) {
	return mountSettings(plugin, {
		boxes: [STYLE_PAGES.box],
		title: "The three Global styling pages",
		description: "The Global styling box on the settings' first page, with a row for each of the heading, inline and block callout style pages.",
	});
}

function websiteRow(plugin) {
	return mountSettings(plugin, {
		boxes: ["website"],
		title: "Publish to the web in the settings",
		description: "The Website box on the settings' first page: the Publish to the web row with its Beta tag and Set up button.",
	});
}

async function webNotice(plugin) {
	// A Quartz 5 site: its configuration file is what Callout Studio looks for.
	plugin.seedNote("quartz.config.yaml", "plugins: []");
	await refreshWebOffer(plugin.app, plugin);
	return mountSettings(plugin, {
		boxes: ["banners", "website"],
		title: "The notice about a published vault",
		description: "A notice at the top of the settings says the vault looks published with Quartz, with Show me and a button to dismiss it, above the Website box.",
	});
}

function importBanner(plugin) {
	plugin.app.plugins = {
		enabledPlugins: new Set(["callout-manager"]),
		manifests: { "callout-manager": { id: "callout-manager", name: "Callout Manager" } },
		plugins: {},
	};
	armCompetitorImportBanner(plugin);
	return mountSettings(plugin, {
		boxes: ["banners", "import-export"],
		title: "The offer to import from another plugin",
		description: "A welcome notice at the top of the settings offers to import from Callout Manager, above the Import and export box.",
	});
}

function dangerZone(plugin) {
	// Saved versions of the setup, so the box offers to restore one.
	recoveryFixture(plugin);
	return mountSettings(plugin, {
		boxes: ["danger-zone"],
		title: "The Danger zone",
		description: "The Danger zone box at the bottom of the settings: Restore an earlier version, Convert to standard Markdown and Reset everything.",
	});
}

async function savingUnreadable(plugin) {
	seedCallouts(plugin);
	Object.assign(plugin.settingsWriter, {
		isFrozen: true, hasRecoveryState: true,
		status: { reason: "unreadable", frozenReason: "unreadable", subscribe: () => () => {} },
	});
	// What recovery found in the file: two versions combined by a sync service.
	plugin.recovery = { diagnose: async () => "combined", listVersions: async () => [] };
	Object.assign(plugin, { retrySettingsRecovery: async () => false, replaceSettingsFile: async () => false, startFreshSettings: async () => false });
	const scene = mountSettings(plugin, {
		boxes: ["banners"],
		title: "Saving paused: the settings file can't be read",
		description: "The Saving is paused notice for a settings file that a sync service combined from two versions, with Replace settings file as the recommended step.",
	});
	await waitFor(() => /replace/i.test(document.querySelector("#guide-scene").textContent), "the replace button");
	settleMascots(3000);
	return scene;
}

export const scenes = {
	"formats-builtin-list": builtInList,
	"create-my-types": myTypes,
	"settings-autocomplete": autocompleteSettings,
	"palette-list": paletteList,
	"global-rows": globalRows,
	"website-row": websiteRow,
	"web-notice": webNotice,
	"import-banner": importBanner,
	"danger-zone": dangerZone,
	"saving-unreadable": savingUnreadable,
};
