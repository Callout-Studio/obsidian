/**
 * tests/support/eachObsidian.ts — run a suite once for every Obsidian the
 * settings harness can be.
 *
 * Why it exists. Obsidian changes how it draws a settings tab, and people run
 * the plugin on old versions and new ones at the same time. A suite that draws
 * the settings as one version only passes while the others are broken, which is
 * how 1.16.2 took the mascot out of the empty lists with every test green.
 *
 * Kept out of declarativeRenderer.ts because the user guide's scenes bundle that
 * file for a browser, where `node:test` does not exist.
 */
import { describe } from "node:test";
import { OBSIDIAN_SETTINGS, type ObsidianSettings } from "./declarativeRenderer";

/** `describe`, once per version; `body` hands the version to the harness it makes. */
export function describeInEachObsidian(name: string, body: (obsidian: ObsidianSettings) => void): void {
	for (const obsidian of OBSIDIAN_SETTINGS) describe(`${name} (Obsidian ${obsidian})`, () => body(obsidian));
}
