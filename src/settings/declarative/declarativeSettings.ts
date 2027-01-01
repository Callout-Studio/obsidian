/**
 * settings/declarative/declarativeSettings.ts — what connects the settings tab
 * to the tree Obsidian draws.
 *
 * Who calls it. The settings tab (SettingsTab.ts): its
 * `getSettingDefinitions()` asks {@link DeclarativeSettings.definitions}, and
 * its `hide()` calls {@link DeclarativeSettings.hide}.
 *
 * The main idea. It holds, for the plugin's whole life:
 * - **the context** every part of the tree is built with (types.ts): the
 *   plugin, the row registry, the parts store, and the ways to draw again and
 *   to jump to a row;
 * - **the updater** (treeUpdater.ts), which asks Obsidian for `update()` at
 *   most once a frame, only when something on the pages has changed (the
 *   signature), and not while the user is in the middle of something;
 * - **the signals** that ask it: the registry and the theme (the four in
 *   sections/tabSubscriptions.ts), the saving status, the language's
 *   download, and the icon pack files (the Icon libraries row's count).
 *   They are wired the first time Obsidian asks for the tree, which
 *   `addSettingTab` does while the plugin loads, and undone when it unloads;
 * - **the visit**: Obsidian has no "the tab opened" hook, so a row with
 *   nothing on screen, drawn on every opening of the main page, starts one
 *   (one version in the history per visit, the theme's styles switch in the
 *   settings window, Escape for the plugin's own pickers, the brush mascot of
 *   an empty list, a look at whether the vault is published, a look at the
 *   icon pack folder). `hide()` ends it.
 */
import type { App } from "obsidian";
import { getLocale } from "../../i18n";
import { refreshWebOffer, webServicesToOffer } from "../../manager/web/webOffer";
import { registerMenuScopeHost } from "../../ui/menuEscape";
import { watchEmptyListMascots } from "../../ui/mascot/mascotPlaces";
import { webSetupHere } from "../../webPanel/setupHere";
import { competitorsToOffer } from "../competitorImportBanner";
import { measureBlockLook, NaturalBlockLook } from "../naturalBlockLook";
import { isRowMenuActive } from "../sections/calloutRowMenu";
import { calloutListsSignature } from "../sections/calloutListsSignature";
import { languageDownloading, tellMissingLanguage } from "../sections/languagePicker";
import { scanRunning } from "../sections/manualScan";
import { activeThemeLabel, partitionCallouts } from "../sections/rowOwnership";
import { subscribeSettingsTab } from "../sections/tabSubscriptions";
import type { SettingsTabPlugin } from "../sections/types";
import { revealCalloutRow } from "./calloutPages";
import type { OwnControl } from "./controlBinding";
import { jumpToRow } from "./jumpToRow";
import { PersistentParts } from "./persistentParts";
import { RowRegistry } from "./rowRegistry";
import { iconLibrariesValue } from "./iconLibrariesPage";
import { nextFrameOrSoon } from "../../utils/elementFrame";
import { buildTreeSafely, treeAfterFailure } from "./safeTree";
import { settingsTree } from "./settingsTree";
import { ownControls } from "./stylePages";
import { interactionInProgress, TreeUpdater } from "./treeUpdater";
import { toObsidianItems, type CsRender, type TreeContext } from "./types";
import type { SettingDefinitionItem } from "obsidian";

/** What it needs from the settings tab. */
export interface DeclarativeTabHost {
	app: App;
	plugin: SettingsTabPlugin;
	/** The tab's main page. Sub-pages are drawn outside it (see {@link contentAreaOf}). */
	containerEl: HTMLElement;
	/** Obsidian's `update()`: build the tree again and draw the open page. */
	update(): void;
}

export class DeclarativeSettings {
	/** The controls that read and write by themselves, by their keys. */
	readonly ownControls: ReadonlyMap<string, OwnControl>;
	private readonly ctx: TreeContext;
	private readonly updater: TreeUpdater;
	private readonly rows = new RowRegistry();
	private readonly parts = new PersistentParts();
	/** Measured where the notes are drawn, which is not the settings' own window. */
	private readonly blockLook = new NaturalBlockLook(() =>
		measureBlockLook(this.host.app.workspace.containerEl.ownerDocument),
	);
	/** Undoes the signals; null until they are wired. */
	private stopListening: (() => void) | null = null;
	/** What ends the visit under way; null while the tab is not open. */
	private endVisit: (() => void) | null = null;
	/** Undone when the visit ends: what the tree's parts registered. */
	private visitDisposers: (() => void)[] = [];

	constructor(private readonly host: DeclarativeTabHost) {
		this.updater = new TreeUpdater({
			signature: () => this.signature(),
			update: () => this.host.update(),
			isBusy: () => interactionInProgress(this.host.containerEl.ownerDocument) || isRowMenuActive(this.host.app),
			schedule: nextFrameOrSoon(() => this.host.containerEl),
		});
		const schedule = nextFrameOrSoon(() => this.host.containerEl);
		this.ctx = {
			app: host.app,
			plugin: host.plugin,
			// "Draw the settings again": the parts call it after a change, which
			// the signature may not see (a scan starting), so it is forced.
			redraw: () => this.updater.request(true),
			revealCallout: (def) => {
				this.updater.request(true);
				revealCalloutRow(this.ctx, def);
			},
			registerDisposer: (dispose) => this.visitDisposers.push(dispose),
			rows: this.rows,
			parts: this.parts,
			blockLook: this.blockLook,
			jumpTo: (rowId, fromKeyboard, pagePath = []) => {
				jumpToRow(
					{ app: host.app, tabId: host.plugin.manifest.id, rows: this.rows, schedule },
					rowId,
					pagePath,
					fromKeyboard,
				);
			},
		};
		this.ownControls = ownControls(this.ctx);
	}

	/**
	 * The tree, for `getSettingDefinitions()`. Never throws: if a part does,
	 * Obsidian gets a tree of one row that says the settings could not be drawn.
	 */
	definitions(): SettingDefinitionItem[] {
		this.listen();
		const tree = toObsidianItems(
			buildTreeSafely(() => settingsTree(this.ctx, this.visitRow()), treeAfterFailure()),
		);
		// What Obsidian draws next is this tree: later requests compare with it.
		this.updater.markDrawn();
		return tree;
	}

	/** The tab was left (or the settings closed): end the visit. */
	hide(): void {
		this.endVisit?.();
		this.endVisit = null;
		for (const dispose of this.visitDisposers.splice(0)) {
			try {
				dispose();
			} catch {
				/* one failing cleanup must not stop the rest */
			}
		}
		this.parts.disposeAll();
		this.blockLook.forget();
	}

	/** Wire the signals, once, and undo them when the plugin unloads. */
	private listen(): void {
		if (this.stopListening) return;
		const { app, plugin } = this.host;
		const request = (force: boolean): void => this.updater.request(force);
		const stops = [
			subscribeSettingsTab(app, plugin, request),
			plugin.settingsWriter.status?.subscribe(() => request(false)),
			plugin.locales.onChange(() => request(false)),
			// A download, a deletion or a look at the folder can change the Icon
			// libraries row's count; the signature reads it, so any other change
			// of a pack (one starting to download) draws nothing.
			plugin.icons.packs.onChange(() => request(false)),
		];
		this.stopListening = () => {
			for (const stop of stops) stop?.();
			this.updater.dispose();
		};
		plugin.register(() => {
			this.stopListening?.();
			this.hide();
		});
	}

	/**
	 * A row with nothing on screen, in the main page's first box: Obsidian
	 * draws it whenever it draws the main page, which it does on every opening
	 * of the tab (a search result on a sub-page too), so drawing it starts the
	 * visit. Starting is done once per visit.
	 */
	private visitRow(): CsRender {
		return {
			id: "settings-visit",
			name: "",
			searchable: false,
			visible: false,
			render: () => this.beginVisit(),
		};
	}

	/** Start a visit: what has to happen once each time the tab opens. */
	private beginVisit(): void {
		if (this.endVisit) return;
		const { app, plugin, containerEl } = this.host;
		// Every edit until the tab is left is one version in the history.
		const endHistoryVisit = plugin.settingsWriter.openVisit?.() ?? null;
		// Obsidian 1.14 opens the settings in a window of their own, with its
		// own copy of the theme: its previews must not show what the switch took away.
		plugin.themeCalloutsOff?.ensure(containerEl.ownerDocument);
		// A language that is still not on the device is told once per visit, and
		// only once the visit lasts: "open the settings" opens the tab that was open
		// last, and the tab that was asked for right after it, in the same moment.
		// Where both are this one, that is a visit that ends as it begins.
		const telling = window.setTimeout(() => tellMissingLanguage(plugin, () => this.ctx.redraw()));
		// A vault that looks published is offered the website export. Looking
		// takes file reads, so the answer comes a moment later, and the page is
		// drawn again only if it changed (manager/web/webOffer.ts). A phone sets
		// no site up, so it does not look (webPanel/setupHere.ts).
		if (webSetupHere())
			void refreshWebOffer(app, plugin).then((changed) => {
				if (changed) this.ctx.redraw();
			});
		// Opening draws the tree last built, and whether this is a phone can
		// have changed since without a signal (a foldable folded shut). The
		// signature reads it, so comparing now draws the Website row and the
		// command list again only if it did.
		this.updater.request();
		// The Icon libraries row's count was known before the tab opened (the
		// look at startup). Looking again catches a pack file a sync brought or
		// someone dropped in since; the row is drawn again only if its count
		// changed, through the packs' signal above.
		void plugin.icons.packs.lookOnDisk();
		// Escape closes the plugin's own pickers first, not the settings, on
		// the sub-pages as on the main one.
		const contentArea = contentAreaOf(containerEl);
		const releaseEscape = registerMenuScopeHost(contentArea, app);
		// An empty list's row carries a place for the brush mascot; bring each
		// one to life as it is drawn, here or on a sub-page (ui/mascot/mascotPlaces.ts).
		const stopMascots = watchEmptyListMascots(contentArea);
		this.endVisit = () => {
			window.clearTimeout(telling);
			endHistoryVisit?.();
			releaseEscape();
			stopMascots();
		};
	}

	/**
	 * Everything the pages show, as one string. It reads the whole settings
	 * object, not a list of the fields the pages read today, so a field added
	 * later cannot be missed; the uploaded pictures are left out (they can be
	 * large, and the rows draw them through the callouts and the icon signal).
	 */
	private signature(): string {
		const { app, plugin } = this.host;
		const { fromTheme, own, builtIn } = partitionCallouts(this.ctx);
		return JSON.stringify(
			[
				calloutListsSignature(this.ctx, activeThemeLabel(app), getLocale(), {
					theme: fromTheme,
					user: own,
					builtin: builtIn,
				}),
				plugin.settings,
				plugin.settingsWriter.isFrozen,
				plugin.settingsWriter.status?.reason ?? null,
				languageDownloading(plugin),
				scanRunning(plugin),
				competitorsToOffer(app, plugin).map((competitor) => competitor.id),
				webServicesToOffer(plugin),
				webSetupHere(),
				iconLibrariesValue(plugin) ?? null,
				this.blockLook.revision(),
			],
			(key, value: unknown) => (key === "userImages" ? undefined : value),
		);
	}
}

/**
 * The part of the settings window that holds the open tab: its main page
 * (`containerEl`) and every sub-page.
 *
 * Found by its class, not as the main page's parent. Up to Obsidian 1.15 the two
 * were the same; 1.16 put the main page in a wrapper of its own, with the
 * sub-pages outside it, and whatever watched the parent stopped seeing them. The
 * parent is what is left where there is no such class.
 */
function contentAreaOf(containerEl: HTMLElement): HTMLElement {
	return (
		containerEl.closest<HTMLElement>(".vertical-tab-content-container") ?? containerEl.parentElement ?? containerEl
	);
}
