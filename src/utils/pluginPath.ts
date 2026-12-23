import { normalizePath } from "obsidian";
import type { App, PluginManifest } from "obsidian";

export interface PluginHost {
	app: Pick<App, "vault">;
	manifest: Pick<PluginManifest, "id" | "dir">;
}

/**
 * A path inside the plugin's own folder, or the folder itself. What is kept
 * there goes away when the plugin is uninstalled. `manifest.dir` is typed as
 * optional, so the folder is worked out when it is missing.
 */
export function pluginPath({ app, manifest }: PluginHost, inside = ""): string {
	const folder = manifest.dir ?? `${app.vault.configDir}/plugins/${manifest.id}`;
	return normalizePath(inside ? `${folder}/${inside}` : folder);
}
