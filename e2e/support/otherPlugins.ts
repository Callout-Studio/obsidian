/**
 * e2e/support/otherPlugins.ts — another plugin in the same vault, written for one story.
 */
import { browser } from "@wdio/globals";
import { obsidianPage } from "wdio-obsidian-service";
import { writeConfigFile } from "./files";

/** Put a plugin in the vault and switch it on. `code` is its main.js. */
export async function installPlugin(id: string, name: string, code: string): Promise<void> {
	const manifest = { id, name, version: "1.0.0", minAppVersion: "1.0.0", description: "", author: "" };
	await writeConfigFile(`plugins/${id}/manifest.json`, JSON.stringify(manifest));
	await writeConfigFile(`plugins/${id}/main.js`, code);
	await browser.executeObsidian(async ({ app }) => {
		const { plugins } = app as unknown as { plugins: { loadManifests(): Promise<void> } };
		await plugins.loadManifests();
	});
	await obsidianPage.enablePlugin(id);
}
