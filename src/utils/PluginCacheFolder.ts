import { pluginPath, type PluginHost } from "./pluginPath";
import type { TaskScope } from "./TaskScope";

/**
 * A folder of the plugin's own that keeps files which can be fetched again.
 *
 * Writing is best-effort: a vault that cannot be written to, or a phone that
 * suspends the app, must not cost the user the file they just downloaded. The
 * file then lasts for this session, and `onBroken` hears of it once.
 */
export class PluginCacheFolder {
	private broken = false;

	constructor(
		private readonly host: PluginHost,
		private readonly name: string,
		private readonly scope: TaskScope,
		private readonly onBroken: () => void,
	) {}

	path(file = ""): string {
		return pluginPath(this.host, file ? `${this.name}/${file}` : this.name);
	}

	/** Whether the file is on disk now. */
	async write(file: string, text: string): Promise<boolean> {
		const { scope } = this;
		if (scope.destroyed) return false;
		const { adapter } = this.host.app.vault;
		const folder = this.path();
		try {
			const exists = await scope.wait(adapter.exists(folder));
			if (scope.destroyed) return false;
			if (!exists) await scope.wait(adapter.mkdir(folder));
			if (scope.destroyed) return false;
			await scope.wait(adapter.write(this.path(file), text));
			return !scope.destroyed;
		} catch (e) {
			if (scope.destroyed) return false;
			console.warn(`[CalloutStudio] could not write ${this.path(file)}`, e);
			if (!this.broken) {
				this.broken = true;
				this.onBroken();
			}
			return false;
		}
	}
}
