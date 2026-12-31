/**
 * tests/repoScripts.test.ts — every file that a script loads is there.
 *
 * Most scripts run only now and then. The ones that draw the pictures of the
 * docs and the store run after a change in the interface, and nothing else opens
 * them. So when a file they need is deleted, nobody notices until the next
 * picture. That is how they broke once, when `tests/support/` was cleaned up.
 */
import assert from "node:assert";
import { readdirSync } from "node:fs";
import { posix, sep } from "node:path";
import { describe, it } from "node:test";
import { literals, readRepoFile, repoFileExists, report } from "./support/sourceScan";

/** The pictures of the websites have their scripts beside them, in `assets/`. */
function scripts(): string[] {
	return ["scripts", "assets"].flatMap((folder) =>
		readdirSync(folder, { recursive: true, encoding: "utf8" })
			.filter((name) => /\.(mjs|mts|ts)$/.test(name))
			.map((name) => posix.join(folder, ...name.split(sep))),
	);
}

/**
 * The files of this repository that a script loads: what it imports
 * (`from "./x.mjs"`), and what it bundles or imports by path
 * (`path.join(root, "scripts/x.mjs")`).
 */
function filesLoadedBy(script: string): string[] {
	const text = readRepoFile(script);
	return literals(text).flatMap(({ kind, value, start }) => {
		if (kind !== "string") return [];
		const before = text.slice(0, start);
		const beside = posix.join(posix.dirname(script), value);
		if (value.startsWith(".") && /\b(from|import)\s*\(?$/.test(before.trimEnd())) return [beside];
		if (!/\.(mjs|ts)$/.test(value)) return [];
		if (/\bjoin\(here, $/.test(before)) return [beside];
		return /\bjoin\((root|REPO), $/.test(before) ? [value] : [];
	});
}

describe("scripts", () => {
	const loaded = scripts().flatMap((script) => filesLoadedBy(script).map((file) => ({ script, file })));

	it("load only files that exist", () => {
		const missing = loaded.filter(({ file }) => !repoFileExists(file) && !repoFileExists(`${file}.ts`));
		assert.deepStrictEqual(
			missing,
			[],
			report(
				"These scripts load a file that is not there, so they cannot run:",
				missing.map(({ script, file }) => `${script} loads ${file}`),
			),
		);
	});

	it("are really read by this test", () => {
		assert.ok(loaded.length > 200, `only ${loaded.length} loaded files were found`);
	});
});
