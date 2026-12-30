/**
 * e2e/support/stagePlugin.ts — the plugin as a user gets it, in a folder of its own.
 *
 * The stories must not take the plugin from the repository's folder. With the setup
 * that docs/internals-docs/46-build-and-test.md recommends, that folder is a plugin
 * somebody uses, with their own data.json in it, and wdio-obsidian-service copies that
 * file along.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** A path in e2e/, from wherever the tests were started. */
export function inE2e(...parts: string[]): string {
	return path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ...parts);
}

/** The three files of a release: where the build leaves each, and its name in the plugin folder. */
const RELEASE_FILES = {
	"main.js": "main.js",
	"manifest.json": "manifest.json",
	"dist/styles.css": "styles.css",
};

export const STAGED_PLUGIN = inE2e(".plugin");

/** Copy what `npm run build` made to {@link STAGED_PLUGIN}, and nothing else. */
export function stagePlugin(): void {
	rmSync(STAGED_PLUGIN, { recursive: true, force: true });
	mkdirSync(STAGED_PLUGIN);
	for (const [built, name] of Object.entries(RELEASE_FILES)) {
		const from = inE2e("..", built);
		if (!existsSync(from)) throw new Error(`There is no ${built}. Run npm run build first.`);
		cpSync(from, path.join(STAGED_PLUGIN, name));
	}
}
