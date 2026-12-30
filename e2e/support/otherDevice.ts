/**
 * e2e/support/otherDevice.ts — another device with the same vault. It has the plugin
 * too, and a sync service brings the settings file it wrote.
 */
import assert from "node:assert/strict";
import { SettingsSync } from "../../src/manager/settingsSync";
import type { CalloutDefinition } from "../../src/types";
import { readConfigFile } from "./files";

export const DATA_FILE = "plugins/callout-studio/data.json";

interface Settings {
	callouts: CalloutDefinition[];
}

/**
 * The settings file as it is now, taken to the other device. `change` is what its
 * user does there, and the text that comes back is the file that device writes.
 */
export async function takeToOtherDevice(): Promise<(change: (settings: Settings) => void) => string> {
	const taken = await readConfigFile(DATA_FILE);
	assert.ok(taken, "there is no settings file to take");
	const sync = new SettingsSync("the-other-device");
	sync.adopt(JSON.parse(taken));
	return (change) => {
		const settings = JSON.parse(taken) as Settings;
		change(settings);
		return JSON.stringify(sync.prepare(settings));
	};
}
