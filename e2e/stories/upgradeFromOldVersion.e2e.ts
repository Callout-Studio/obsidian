/**
 * e2e/stories/upgradeFromOldVersion.e2e.ts — a vault that was used with 2.12, with the
 * settings file and the device's own notes that those versions really left (the files are
 * in tests/fixtures): Obsidian starts with this version, and all of it is still there.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, ownCallout } from "../support/callouts";
import { DATA_FILE, listConfigFolder, readConfigFile, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readCallouts, readWriting, writeAt } from "../support/notes";
import { isInPalette, runFromPalette } from "../support/palette";
import { openPage, openSettings } from "../support/settingsScreen";
import { inE2e } from "../support/stagePlugin";
import { eventually, readTexts, story, text } from "../support/story";
import type { PluginData } from "../../src/types";

const OLD_CSS = '.callout[data-callout="local-only"] { --callout-color: 197, 32, 79; }';

interface OldVault {
	saved: PluginData;
	legacyLocalRaw: string;
}

const readOldVault = async (version: string): Promise<OldVault> =>
	JSON.parse(await readFile(inE2e("..", "tests", "fixtures", `upgrade-${version}.json`), "utf8")) as OldVault;

/** Leave the vault and this device as the old version did, and start Obsidian again. */
async function startAfter({ saved, legacyLocalRaw }: OldVault): Promise<void> {
	await obsidianPage.disablePlugin("callout-studio");
	await browser.executeObsidian(
		({ app }, id, local, css) => {
			for (const key of Object.keys(localStorage)) if (key.includes(id)) localStorage.removeItem(key);
			const vault = (app as unknown as { appId: string }).appId;
			localStorage.setItem(`${vault}-callout-studio-local`, local);
			localStorage.setItem(`${vault}-callout-studio-css`, css);
		},
		"callout-studio",
		legacyLocalRaw,
		OLD_CSS,
	);
	await writeConfigFile(DATA_FILE, JSON.stringify(saved, null, 2));
	await browser.reloadObsidian();
}

const COMMAND = "Wrap in command-fallback block callout";

for (const [nth, version] of ["2.12.0", "2.12.2"].entries()) {
	story(`A vault that was used with ${version}`, () => {
		it("starts with the callouts as they were, and greets nobody", async () => {
			if (nth === 0) await closeWelcome();
			await startAfter(await readOldVault(version));
			await openNote(
				"Old.md",
				"> [!kept-custom] One\n\n> [!kept-alias] Two\n\n> [!claimed-fallback] Three",
				"reading",
			);
			for (const id of ["kept-custom", "kept-alias", "claimed-fallback"]) {
				await eventually(async () => (await readCallouts(id))[0]?.icon, "lucide-book");
				assert.ok(["#f1ab23", "#ab23f1"].includes((await readCallouts(id))[0]!.accent));
			}
			assert.equal(await $(".cs-welcome-modal").isExisting(), false);
		});

		it("still has the user's command, and it does what it did", async () => {
			await writeAt("so‸up");
			await eventually(() => isInPalette(COMMAND), true);
			await runFromPalette(COMMAND);
			await eventually(readWriting, "> [!command-fallback] command-fallback‸\n> soup");
		});

		it("keeps a copy of what the old version left on this device", async () => {
			await eventually(
				async () =>
					(await listConfigFolder("plugins/callout-studio/backups")).some((name) => /legacy/.test(name)),
				true,
			);
		});

		it("saves a new callout beside the old ones", async () => {
			await addCallouts(ownCallout("recipe", "Recipe"));
			await eventually(async () => (await readConfigFile(DATA_FILE))?.includes('"recipe"'), true);
			const { callouts } = JSON.parse((await readConfigFile(DATA_FILE))!) as PluginData;
			const ids = callouts.filter((row) => !row.builtIn).map((row) => row.id);
			assert.deepEqual(ids.sort(), ["claimed-fallback", "command-fallback", "kept-custom", "recipe"]);
			await openSettings();
			await openPage(text("settings.myCalloutTypes"));
			await eventually(async () => (await readTexts(".setting-page .cs-row-name")).length, 4);
		});
	});
}
