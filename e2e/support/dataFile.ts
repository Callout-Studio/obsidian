import { browser } from "@wdio/globals";
import type { CalloutDefinition } from "../../src/types";

/** The user's own callouts in the plugin's data.json, as it is on the disk now. */
export async function readSavedCallouts(): Promise<CalloutDefinition[]> {
	const rows = await browser.executeObsidian(async ({ app, plugins }) => {
		const path = `${plugins.calloutStudio.manifest.dir}/data.json`;
		if (!(await app.vault.adapter.exists(path))) return [];
		const data = JSON.parse(await app.vault.adapter.read(path)) as { callouts: CalloutDefinition[] };
		return data.callouts;
	});
	return rows.filter((row) => !row.builtIn);
}
