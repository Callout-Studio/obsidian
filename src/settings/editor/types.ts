import type { SettingsAdoptionOptions } from "../../manager/settingsAdopt";
import type { App } from "obsidian";
import type { CalloutRegistry } from "../../manager/CalloutRegistry";
import type { SettingsWriter } from "../../manager/SettingsWriter";
import type { CSSInjector } from "../../manager/CSSInjector";
import type { IconService } from "../../icons/IconService";
import type { CalloutDefinition, CalloutIcon, CalloutRenderRole, PluginSettings } from "../../types";
import type { EditorForm } from "./editorForm";

export interface CalloutEditorOptions {
	seedDisplayName?: string;
	/** A normalized token id to preserve verbatim while creating. */
	seedCalloutId?: string;
	/** The callout token already exists in a note (autocomplete or context menu). */
	createFromToken?: boolean;
}

export interface CalloutEditorPlugin {
	app: App;
	registry: CalloutRegistry;
	cssInjector: CSSInjector;
	settings: PluginSettings;
	settingsEditOpen: boolean;
	settingsWriter: Pick<SettingsWriter, "isFrozen" | "isDestroyed" | "matchesLastWrite"> &
		Partial<Pick<SettingsWriter, "status">>;
	saveSettings(): Promise<void>;
	retrySettingsRecovery?(options?: SettingsAdoptionOptions): Promise<boolean>;
	startFreshSettings?(): Promise<boolean>;

	refreshCallouts(): void;
	refreshRenderModes(): void;
	ensureIconArtwork(icon: CalloutIcon): Promise<void>;
	hasIconFetchFailed(icon: CalloutIcon, role: CalloutRenderRole): boolean;

	/** Handed on to the icon picker, whose Icon libraries window deletes libraries. */
	icons: Pick<IconService, "packs" | "deleteLibrary">;

	customCommands: {
		migrateCalloutId(oldId: string, newId: string): void;
	};
}

/** What every row of the editor is given to work with. */
export interface EditorRowHost {
	readonly plugin: CalloutEditorPlugin;
	/** The fields the rows show and write. */
	readonly form: EditorForm;
	/** The shipped callout of a built-in: what each ↺ goes back to. */
	readonly builtInDefault: CalloutDefinition | undefined;
	/** The saved ID, or null while the callout is new. A save can change it. */
	readonly existingId: () => string | null;
	/** The form changed: draw the preview again, and look at Save again. */
	readonly formChanged: () => void;
	/** Something Save depends on changed, and nothing the preview draws. */
	readonly saveStateChanged: () => void;
}
